import { create } from "zustand";
import * as cloud from "../cloudApi";

const STORAGE_KEY = "creator-os-account";
const AUTOSYNC_KEY = "creator-os-autosync";

export type AuthStatus = "loading" | "anon" | "authed";
export type SyncStatus = "idle" | "syncing" | "saved" | "error";

interface Persisted {
  token: string;
  email: string;
}

function readPersisted(): Persisted | null {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (raw && typeof raw.token === "string" && typeof raw.email === "string") return raw;
  } catch {
    /* ignore */
  }
  return null;
}

function writePersisted(p: Persisted | null) {
  try {
    if (p) localStorage.setItem(STORAGE_KEY, JSON.stringify(p));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* private mode / quota — session stays in memory for this tab */
  }
}

// Auto-sync preference (per device). Defaults to on.
function readAutoSync(): boolean {
  try {
    return localStorage.getItem(AUTOSYNC_KEY) !== "false";
  } catch {
    return true;
  }
}

interface AccountState {
  token: string | null;
  email: string | null;
  status: AuthStatus;
  authError: string | null;
  busy: boolean;
  sync: SyncStatus;
  syncError: string | null;
  autoSync: boolean;

  hydrate: () => void;
  signup: (email: string, password: string) => Promise<boolean>;
  login: (email: string, password: string) => Promise<boolean>;
  requestReset: (email: string) => Promise<boolean>;
  logout: () => void;
  setToken: (token: string) => void;
  setSync: (sync: SyncStatus, error?: string | null) => void;
  setAutoSync: (v: boolean) => void;
  clearAuthError: () => void;
}

export const useAccount = create<AccountState>((set) => ({
  token: null,
  email: null,
  status: "loading",
  authError: null,
  busy: false,
  sync: "idle",
  syncError: null,
  autoSync: readAutoSync(),

  hydrate: () => {
    const p = readPersisted();
    if (p) set({ token: p.token, email: p.email, status: "authed" });
    else set({ status: "anon" });
  },

  signup: async (email, password) => {
    set({ busy: true, authError: null });
    try {
      const res = await cloud.signup(email, password);
      writePersisted({ token: res.token, email: res.email });
      set({ token: res.token, email: res.email, status: "authed", busy: false });
      return true;
    } catch (e: any) {
      set({ busy: false, authError: e?.message || "Sign up failed." });
      return false;
    }
  },

  login: async (email, password) => {
    set({ busy: true, authError: null });
    try {
      const res = await cloud.login(email, password);
      writePersisted({ token: res.token, email: res.email });
      set({ token: res.token, email: res.email, status: "authed", busy: false });
      return true;
    } catch (e: any) {
      set({ busy: false, authError: e?.message || "Login failed." });
      return false;
    }
  },

  requestReset: async (email) => {
    set({ busy: true, authError: null });
    try {
      await cloud.requestReset(email);
      set({ busy: false });
      return true;
    } catch (e: any) {
      set({ busy: false, authError: e?.message || "Could not send reset email." });
      return false;
    }
  },

  logout: () => {
    writePersisted(null);
    set({ token: null, email: null, status: "anon", sync: "idle", syncError: null });
  },

  // Replace the session token (e.g. after a password change re-issues one) so
  // the current session keeps working.
  setToken: (token) => {
    const email = useAccount.getState().email;
    if (email) writePersisted({ token, email });
    set({ token });
  },

  setSync: (sync, error = null) => set({ sync, syncError: error }),
  setAutoSync: (v) => {
    try {
      localStorage.setItem(AUTOSYNC_KEY, String(v));
    } catch {
      /* ignore */
    }
    set({ autoSync: v });
  },
  clearAuthError: () => set({ authError: null }),
}));
