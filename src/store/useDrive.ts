import { create } from "zustand";
import {
  connect as driveConnect,
  disconnect as driveDisconnect,
  isConnected,
  backupProfile,
  restoreProfile,
  openDriveFolder,
  effectiveClientId,
  setClientId,
} from "../drive";
import { currentUser } from "../auth";
import { useStore } from "./useStore";
import { flushNow } from "./cloudSync";

interface DriveUiState {
  connected: boolean;
  busy: boolean;
  progress: number;
  status: string;
  tone: "idle" | "good" | "bad";
  clientId: string;
  lastBackupAt: string | null;
  lastRestoreAt: string | null;

  setClientId: (id: string) => void;
  connect: () => Promise<void>;
  disconnect: () => void;
  backup: () => Promise<void>;
  restore: () => Promise<void>;
  openFolder: () => Promise<void>;
}

export const useDrive = create<DriveUiState>((set, get) => ({
  connected: isConnected(),
  busy: false,
  progress: 0,
  status: "Not connected",
  tone: "idle",
  clientId: effectiveClientId(),
  lastBackupAt: null,
  lastRestoreAt: null,

  setClientId: (id) => {
    setClientId(id);
    set({ clientId: effectiveClientId() });
  },

  connect: async () => {
    set({ busy: true, progress: 30, status: "Connecting to Google...", tone: "idle" });
    try {
      await driveConnect();
      set({ connected: true, progress: 100, status: "Connected to Google Drive", tone: "good" });
    } catch (e: any) {
      set({ connected: false, progress: 0, status: e?.message || "Connection failed", tone: "bad" });
    } finally {
      setTimeout(() => set({ busy: false, progress: 0 }), 1200);
    }
  },

  disconnect: () => {
    driveDisconnect();
    set({ connected: false, status: "Not connected", tone: "idle" });
  },

  backup: async () => {
    if (!isConnected()) {
      await get().connect();
      if (!isConnected()) return;
    }
    set({ busy: true, progress: 40, status: "Backing up profile...", tone: "idle" });
    try {
      const state = useStore.getState().exportState();
      await backupProfile(currentUser(), state);
      set({
        progress: 100,
        status: `Backed up "${currentUser()}" to Drive`,
        tone: "good",
        lastBackupAt: new Date().toISOString(),
      });
    } catch (e: any) {
      set({ progress: 0, status: e?.message || "Backup failed", tone: "bad" });
    } finally {
      setTimeout(() => set({ busy: false, progress: 0 }), 1200);
    }
  },

  restore: async () => {
    if (!isConnected()) {
      await get().connect();
      if (!isConnected()) return;
    }
    set({ busy: true, progress: 45, status: "Restoring profile...", tone: "idle" });
    try {
      const incoming = await restoreProfile(currentUser());
      if (!incoming) {
        set({ progress: 0, status: "No cloud backup found for this profile", tone: "bad" });
        return;
      }
      // Mark the restore as an unsynced local change so it also pushes to the
      // cloud backend and isn't discarded by the next cloud pull on reload.
      useStore.getState().importState(incoming as any, { markSynced: false });
      flushNow();
      set({
        progress: 100,
        status: `Restored "${currentUser()}" from Drive`,
        tone: "good",
        lastRestoreAt: new Date().toISOString(),
      });
    } catch (e: any) {
      set({ progress: 0, status: e?.message || "Restore failed", tone: "bad" });
    } finally {
      setTimeout(() => set({ busy: false, progress: 0 }), 1200);
    }
  },

  openFolder: async () => {
    try {
      if (!isConnected()) await get().connect();
      await openDriveFolder();
    } catch (e: any) {
      set({ status: e?.message || "Unable to open folder", tone: "bad" });
    }
  },
}));
