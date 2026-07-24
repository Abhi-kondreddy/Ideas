// Google Drive sync (browser, GIS token client + Drive REST).
// Stores a visible folder "Creator OS Data" with one subfolder per profile,
// each containing state.json for that profile.

import { safeUserId } from "./auth";

const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.file";
const PREFS_KEY = "creator-os-drive-prefs-v1";
export const DRIVE_FOLDER_NAME = "Creator OS Data";
// Default OAuth client ID (reused from your existing setup; editable in UI).
export const DEFAULT_CLIENT_ID =
  "224145418747-t7v5u9vro7gnth5rblh6447tu1k5mmu2.apps.googleusercontent.com";

interface DrivePrefs {
  clientId: string;
  folderId: string;
  fileMap: Record<string, string>; // userId -> state file id
  folderMap: Record<string, string>; // userId -> profile folder id
}

declare global {
  interface Window {
    google?: any;
  }
}

let tokenClient: any = null;
let accessToken = "";
let connectedEmail = "";

export function readPrefs(): DrivePrefs {
  try {
    const p = JSON.parse(localStorage.getItem(PREFS_KEY) || "{}");
    return {
      clientId: String(p.clientId || ""),
      folderId: String(p.folderId || ""),
      fileMap: p.fileMap && typeof p.fileMap === "object" ? p.fileMap : {},
      folderMap: p.folderMap && typeof p.folderMap === "object" ? p.folderMap : {},
    };
  } catch {
    return { clientId: "", folderId: "", fileMap: {}, folderMap: {} };
  }
}

export function writePrefs(next: DrivePrefs): void {
  localStorage.setItem(PREFS_KEY, JSON.stringify(next));
}

export function effectiveClientId(): string {
  return readPrefs().clientId || DEFAULT_CLIENT_ID;
}

export function setClientId(id: string): void {
  const p = readPrefs();
  p.clientId = id.trim();
  writePrefs(p);
  tokenClient = null;
}

export function isConnected(): boolean {
  return !!accessToken;
}

export function getConnectedEmail(): string {
  return connectedEmail;
}

export function disconnect(): void {
  accessToken = "";
  connectedEmail = "";
}

function ensureTokenClient(): any {
  if (!window.google?.accounts?.oauth2) {
    throw new Error("Google Identity script not loaded yet. Refresh and retry.");
  }
  if (!tokenClient) {
    tokenClient = window.google.accounts.oauth2.initTokenClient({
      client_id: effectiveClientId(),
      scope: DRIVE_SCOPE,
      callback: () => {},
    });
  }
  return tokenClient;
}

export function connect(): Promise<void> {
  return new Promise((resolve, reject) => {
    let client: any;
    try {
      client = ensureTokenClient();
    } catch (e) {
      reject(e);
      return;
    }
    client.callback = (resp: any) => {
      if (resp?.error) {
        reject(new Error(resp.error));
        return;
      }
      accessToken = String(resp?.access_token || "");
      connectedEmail = "Google account connected";
      resolve();
    };
    client.requestAccessToken({ prompt: accessToken ? "" : "consent" });
  });
}

async function driveFetch(path: string, init: RequestInit = {}): Promise<Response> {
  if (!accessToken) throw new Error("Not connected to Google Drive.");
  const headers = new Headers(init.headers || {});
  headers.set("Authorization", `Bearer ${accessToken}`);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  let res: Response;
  try {
    res = await fetch(`https://www.googleapis.com/${path}`, {
      ...init,
      headers,
      signal: init.signal ?? controller.signal,
    });
  } catch (e: any) {
    throw new Error(
      e?.name === "AbortError" ? "Google Drive request timed out." : "Google Drive network error."
    );
  } finally {
    clearTimeout(timer);
  }
  if (res.status === 401) {
    throw new Error("Google session expired. Reconnect Google Drive.");
  }
  return res;
}

async function findOrCreateFolder(name: string, parentId?: string): Promise<string> {
  const parentClause = parentId ? ` and '${parentId}' in parents` : "";
  const q = encodeURIComponent(
    `name='${name}' and mimeType='application/vnd.google-apps.folder' and trashed=false${parentClause}`
  );
  const listRes = await driveFetch(`drive/v3/files?q=${q}&fields=files(id,name)`);
  const list = await listRes.json();
  if (Array.isArray(list.files) && list.files[0]?.id) return list.files[0].id;

  const meta: any = {
    name,
    mimeType: "application/vnd.google-apps.folder",
  };
  if (parentId) meta.parents = [parentId];
  const createRes = await driveFetch("drive/v3/files?fields=id", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(meta),
  });
  const created = await createRes.json();
  return created.id;
}

async function ensureRootFolder(): Promise<string> {
  const prefs = readPrefs();
  const id = await findOrCreateFolder(DRIVE_FOLDER_NAME);
  prefs.folderId = id;
  writePrefs(prefs);
  return id;
}

async function ensureProfileFolder(userId: string): Promise<string> {
  const root = await ensureRootFolder();
  const id = await findOrCreateFolder(`profile_${safeUserId(userId)}`, root);
  const prefs = readPrefs();
  prefs.folderMap[userId] = id;
  writePrefs(prefs);
  return id;
}

async function findStateFile(folderId: string): Promise<string> {
  const q = encodeURIComponent(
    `name='state.json' and trashed=false and '${folderId}' in parents`
  );
  const res = await driveFetch(
    `drive/v3/files?q=${q}&fields=files(id,modifiedTime)&orderBy=modifiedTime desc`
  );
  const list = await res.json();
  return Array.isArray(list.files) && list.files[0]?.id ? list.files[0].id : "";
}

async function uploadState(folderId: string, existingId: string, payload: unknown): Promise<string> {
  const boundary = "creatoros" + Math.random().toString(36).slice(2);
  const metadata: any = { name: "state.json", mimeType: "application/json" };
  if (!existingId) metadata.parents = [folderId];

  const body =
    `--${boundary}\r\n` +
    "Content-Type: application/json; charset=UTF-8\r\n\r\n" +
    JSON.stringify(metadata) +
    `\r\n--${boundary}\r\n` +
    "Content-Type: application/json\r\n\r\n" +
    JSON.stringify(payload) +
    `\r\n--${boundary}--`;

  const method = existingId ? "PATCH" : "POST";
  const path = existingId
    ? `upload/drive/v3/files/${existingId}?uploadType=multipart&fields=id`
    : `upload/drive/v3/files?uploadType=multipart&fields=id`;

  const res = await driveFetch(path, {
    method,
    headers: { "Content-Type": `multipart/related; boundary=${boundary}` },
    body,
  });
  const out = await res.json();
  return out.id;
}

export async function backupProfile(userId: string, state: unknown): Promise<void> {
  const folderId = await ensureProfileFolder(userId);
  const prefs = readPrefs();
  let fileId = prefs.fileMap[userId] || (await findStateFile(folderId));
  fileId = await uploadState(folderId, fileId, {
    profile: userId,
    updatedAt: new Date().toISOString(),
    state,
  });
  prefs.fileMap[userId] = fileId;
  writePrefs(prefs);
}

export async function restoreProfile(userId: string): Promise<unknown | null> {
  const root = readPrefs().folderId || (await ensureRootFolder());
  const q = encodeURIComponent(
    `name='profile_${safeUserId(userId)}' and mimeType='application/vnd.google-apps.folder' and trashed=false and '${root}' in parents`
  );
  const folderRes = await driveFetch(`drive/v3/files?q=${q}&fields=files(id)`);
  const folderList = await folderRes.json();
  const folderId = folderList.files?.[0]?.id;
  if (!folderId) return null;

  const fileId = await findStateFile(folderId);
  if (!fileId) return null;

  const res = await driveFetch(`drive/v3/files/${fileId}?alt=media`);
  const json = await res.json();
  return json?.state ?? null;
}

export async function openDriveFolder(): Promise<void> {
  const id = await ensureRootFolder();
  window.open(
    `https://drive.google.com/drive/folders/${id}`,
    "_blank",
    "noopener,noreferrer"
  );
}
