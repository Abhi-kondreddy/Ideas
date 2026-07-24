import { useStore, dataFingerprint } from "./useStore";
import { useAccount } from "./useAccount";
import { emptyState } from "../data/seed";
import { currentUser } from "../auth";
import * as cloud from "../cloudApi";
import { ApiError } from "../cloudApi";
import type { AppState } from "../types";

const DEBOUNCE_MS = 1500;
const OWNER_KEY = "creator-os-data-owner"; // which account+profile the local data belongs to

let pulling = false; // guard so importing cloud data doesn't trigger a push
let pushTimer: ReturnType<typeof setTimeout> | null = null;
let subscribed = false;

function isUnauthorized(err: unknown): boolean {
  const status = (err as ApiError)?.status;
  if (status === 401 || status === 403) return true;
  return /unauthorized/i.test((err as Error)?.message || "");
}

function localIsDirty(): boolean {
  const s = useStore.getState();
  return dataFingerprint(s as AppState) !== (s.syncMeta.lastSyncedHash || "");
}

// True when the local store holds real user data (not a fresh/empty profile).
// Used so a cloud "no data" response never wipes an existing local profile.
function localHasData(): boolean {
  const s = useStore.getState();
  return (
    s.content.length > 0 ||
    s.posts.length > 0 ||
    s.trips.length > 0 ||
    s.goals.length > 0 ||
    s.ideas.length > 0 ||
    s.calendar.length > 0 ||
    s.collaborations.length > 0 ||
    s.income.length > 0 ||
    s.reflections.length > 0 ||
    s.savedPlaces.length > 0
  );
}

// Cloud data belongs to a specific account AND local profile. Binding both
// prevents switching local profiles from pushing one profile's data over
// another profile's cloud copy under the same account.
function activeOwnerKey(): string {
  const email = useAccount.getState().email || "";
  return `${email}::${currentUser()}`;
}

function getOwner(): string | null {
  try {
    return localStorage.getItem(OWNER_KEY);
  } catch {
    return null;
  }
}

function setOwner(key: string): void {
  try {
    localStorage.setItem(OWNER_KEY, key);
  } catch {
    /* ignore */
  }
}

// Pull the account's data from the cloud. If the account has no data yet
// (brand-new signup), seed it with an empty profile.
export async function pullFromCloud(token: string): Promise<void> {
  // Local dev has no backend: keep whatever is in the persisted local store
  // (sample data on first run, or your test edits) and mark it as synced so the
  // sync indicator stays happy. Never wipe to an empty profile here.
  if (cloud.devBypass) {
    setOwner(activeOwnerKey());
    useStore.getState().markSynced();
    useAccount.getState().setSync("saved");
    return;
  }

  pulling = true;
  useAccount.getState().setSync("syncing");
  try {
    const res = await cloud.pullState(token);
    const ownerKey = activeOwnerKey();
    // Local data belongs to this same account+profile if we've synced it before
    // on this device. In that case, unsynced local edits (e.g. auto-sync was
    // off, or a push hadn't completed before a refresh) must NOT be clobbered
    // by the older cloud copy — keep them and let the user push.
    const sameOwner = getOwner() === ownerKey;

    if (res.found && res.state) {
      if (sameOwner && localIsDirty()) {
        // Preserve local unsynced changes instead of overwriting with cloud.
        if (useAccount.getState().autoSync) schedulePush();
        else useAccount.getState().setSync("idle");
        return;
      }
      // Existing account with no local changes: load their data.
      useStore.getState().importState(res.state as Partial<AppState>);
      setOwner(ownerKey);
      useAccount.getState().setSync("saved");
    } else {
      // No cloud data returned. Only keep/push local data when it genuinely
      // belongs to THIS account+profile (sameOwner) — this protects against a
      // transient backend hiccup wiping a returning user. Otherwise (brand-new
      // signup, or a different account after logout on a shared device) start
      // from an empty profile so we never leak/seed one account's data into
      // another's cloud, and never push sample seed data as real data.
      if (sameOwner && localHasData()) {
        setOwner(ownerKey);
        if (useAccount.getState().autoSync) schedulePush();
        else useAccount.getState().setSync("idle");
      } else {
        useStore.getState().importState(emptyState());
        const state = useStore.getState().exportState();
        const hash = dataFingerprint(state);
        await cloud.pushState(token, state, hash);
        useStore.getState().markSynced(hash);
        setOwner(ownerKey);
        useAccount.getState().setSync("saved");
      }
    }
  } catch (e) {
    if (isUnauthorized(e)) {
      useAccount.getState().logout();
      return;
    }
    useAccount.getState().setSync("error", (e as Error)?.message || "Sync failed");
  } finally {
    pulling = false;
  }
}

async function flush(): Promise<void> {
  const acct = useAccount.getState();
  if (acct.status !== "authed" || !acct.token || pulling) return;

  // Never push a different local profile's data over the cloud copy that
  // belongs to another profile under this account. If the active profile isn't
  // the one we last synced, hold off until an explicit pull for it.
  const ownerKey = activeOwnerKey();
  const owner = getOwner();
  if (owner && owner !== ownerKey) {
    acct.setSync("idle");
    return;
  }

  const state = useStore.getState().exportState();
  const hash = dataFingerprint(state);
  if (hash === (useStore.getState().syncMeta.lastSyncedHash || "")) {
    acct.setSync("saved");
    return;
  }

  acct.setSync("syncing");
  try {
    await cloud.pushState(acct.token, state, hash);
    useStore.getState().markSynced(hash);
    setOwner(ownerKey);
    useAccount.getState().setSync("saved");
  } catch (e) {
    if (isUnauthorized(e)) {
      useAccount.getState().logout();
      return;
    }
    useAccount.getState().setSync("error", (e as Error)?.message || "Sync failed");
  }
}

function schedulePush() {
  if (pushTimer) clearTimeout(pushTimer);
  useAccount.getState().setSync("syncing");
  pushTimer = setTimeout(() => {
    pushTimer = null;
    void flush();
  }, DEBOUNCE_MS);
}

// Force an immediate save (used by the manual retry / sync-now control).
export function flushNow(): void {
  if (pushTimer) {
    clearTimeout(pushTimer);
    pushTimer = null;
  }
  void flush();
}

// Subscribe once: any change to the syncable data schedules a debounced push.
export function initAutoSync(): void {
  if (subscribed) return;
  subscribed = true;

  // Cross-tab safety: if another tab writes this profile's persisted state,
  // rehydrate so we don't overwrite their changes with our in-memory copy.
  if (typeof window !== "undefined") {
    window.addEventListener("storage", (e) => {
      if (!e.key || pulling) return;
      if (e.key.startsWith("creator-os-state-v1__")) {
        const persist = (useStore as unknown as {
          persist?: { rehydrate?: () => void };
        }).persist;
        try {
          persist?.rehydrate?.();
        } catch {
          /* ignore */
        }
      }
    });
  }

  useStore.subscribe((state) => {
    const acct = useAccount.getState();
    if (acct.status !== "authed" || !acct.token || pulling) return;
    // When auto-sync is off, changes accumulate locally until the user pushes
    // them manually (reduces the number of function calls).
    if (!acct.autoSync) return;
    const fp = dataFingerprint(state as AppState);
    if (fp === (state.syncMeta.lastSyncedHash || "")) return; // nothing new to save
    schedulePush();
  });
}
