import { create } from "zustand";
import { useStore } from "./useStore";
import {
  ytConnect,
  ytIsConnected,
  ytDisconnect,
  fetchMyChannels,
  fetchChannelSnapshot,
  fetchChannelAnalytics,
  fetchTopVideos,
  rangeToDates,
} from "../services/youtube";
import {
  igConnect,
  igConnectSilent,
  igIsConnected,
  igDisconnect,
  listIgAccounts,
  fetchIgSnapshot,
  fetchIgInsights,
  fetchIgTopMedia,
  readMetaAppId,
  setMetaAppId as persistMetaAppId,
} from "../services/instagram";

const uid = () => Math.random().toString(36).slice(2, 10);
const STALE_MS = 6 * 3600 * 1000;

interface IntegrationsUi {
  ytBusy: boolean;
  igBusy: boolean;
  ytConnected: boolean;
  igConnected: boolean;
  status: string;
  tone: "idle" | "good" | "bad";
  metaAppId: string;
  scope: string; // shared analytics filter: all | yt | ig | yt:<id> | ig:<id>

  setScope: (scope: string) => void;
  setMetaAppId: (id: string) => void;
  addYouTube: () => Promise<void>;
  syncYouTube: (channelId: string, interactive?: boolean, opts?: SyncOpts) => Promise<void>;
  syncAllYouTube: (interactive?: boolean, opts?: SyncOpts) => Promise<void>;
  disconnectYouTube: () => void;

  addInstagram: () => Promise<void>;
  syncInstagram: (igUserId: string, interactive?: boolean, opts?: SyncOpts) => Promise<void>;
  syncAllInstagram: (interactive?: boolean, opts?: SyncOpts) => Promise<void>;
  disconnectInstagram: () => void;

  refreshStale: () => Promise<void>;
}

// skipPosts = only refresh the lightweight analytics/snapshot (used when the
// user just switches the date range, so we don't re-pull the whole posts feed).
interface SyncOpts {
  skipPosts?: boolean;
}

// Earliest date the YouTube Analytics API reliably accepts for historical
// queries; older dates can be rejected with a 403 "Forbidden".
const YT_ALL_TIME_START = "2008-01-01";

// Heuristic: does this error look like an auth/permission problem (vs a
// transient network error)? Used to decide whether to re-prompt for consent.
function isAuthIssue(e: unknown): boolean {
  const msg = (e as any)?.message ? String((e as any).message) : "";
  return /expired|authoriz|permission|forbidden|403|401|scope|not properly/i.test(msg);
}

async function ensureYt(interactive: boolean) {
  if (ytIsConnected()) return;
  try {
    await ytConnect("");
  } catch (e) {
    if (interactive) await ytConnect("consent select_account");
    else throw e;
  }
}

async function ensureIg(interactive: boolean) {
  if (igIsConnected()) return;
  const ok = await igConnectSilent().catch(() => false);
  if (!ok) {
    if (interactive) await igConnect();
    else throw new Error("Instagram session expired.");
  }
}

export const useIntegrations = create<IntegrationsUi>((set, get) => ({
  ytBusy: false,
  igBusy: false,
  ytConnected: false,
  igConnected: false,
  status: "",
  tone: "idle",
  metaAppId: readMetaAppId(),
  scope: "all",

  setScope: (scope) => set({ scope }),
  setMetaAppId: (id) => {
    persistMetaAppId(id);
    set({ metaAppId: readMetaAppId() });
  },

  // ---- YouTube ----
  addYouTube: async () => {
    set({ ytBusy: true, status: "Connecting to YouTube...", tone: "idle" });
    try {
      await ytConnect("consent select_account");
      set({ ytConnected: true, status: "Fetching channels..." });
      const channels = await fetchMyChannels();
      if (channels.length === 0) {
        set({ status: "No YouTube channel found on that account.", tone: "bad" });
        return;
      }
      const st = useStore.getState();
      for (const c of channels) {
        const existing = st.integrations.youtube.find(
          (x) => x.channel.channelId === c.channel.channelId
        );
        if (!existing) {
          st.addYtChannel({
            channel: { ...c.channel, id: uid(), addedAt: new Date().toISOString() },
            snapshots: [c.snapshot],
            analytics: [],
            topVideos: [],
          });
        }
        await get().syncYouTube(c.channel.channelId, false);
      }
      set({ status: `Connected ${channels.length} channel(s).`, tone: "good" });
    } catch (e: any) {
      set({ status: e?.message || "Could not connect YouTube.", tone: "bad" });
    } finally {
      set({ ytBusy: false });
    }
  },

  syncYouTube: async (channelId, interactive = true, opts = {}) => {
    set({ ytBusy: true, status: "Syncing YouTube...", tone: "idle" });
    const run = async () => {
      const range = useStore.getState().integrations.rangeDays;
      const { startDate, endDate } = rangeToDates(range);
      // Snapshot + analytics are the fast, reliable part; fetch them first so a
      // range switch is quick and the charts always update.
      const [snapshot, analytics] = await Promise.all([
        fetchChannelSnapshot(channelId),
        fetchChannelAnalytics(channelId, startDate, endDate),
      ]);
      const st = useStore.getState();
      st.pushYtSnapshot(channelId, snapshot);
      st.setYtChannelData(channelId, { analytics, lastSyncedAt: new Date().toISOString() });

      // The posts feed (all-time top videos) is best-effort and never blocks or
      // fails the sync: if the all-time query is rejected, fall back to the
      // selected range, then to whatever is already cached.
      if (!opts.skipPosts) {
        try {
          const top = await fetchTopVideos(channelId, YT_ALL_TIME_START, endDate, 50);
          useStore.getState().setYtChannelData(channelId, { topVideos: top });
        } catch {
          try {
            const top = await fetchTopVideos(channelId, startDate, endDate, 50);
            useStore.getState().setYtChannelData(channelId, { topVideos: top });
          } catch {
            /* keep cached top videos */
          }
        }
      }
    };
    try {
      await ensureYt(interactive);
      set({ ytConnected: true });
      try {
        await run();
      } catch (err: any) {
        // The active token likely belongs to a different Google account than
        // this channel. Let the user re-pick the owning account and retry once.
        if (interactive && isAuthIssue(err)) {
          await ytConnect("consent select_account");
          await run();
        } else {
          throw err;
        }
      }
      set({ status: "YouTube synced.", tone: "good" });
    } catch (e: any) {
      set({ status: e?.message || "YouTube sync failed.", tone: "bad" });
      throw e;
    } finally {
      set({ ytBusy: false });
    }
  },

  syncAllYouTube: async (interactive = true, opts = {}) => {
    const channels = useStore.getState().integrations.youtube;
    for (const c of channels) {
      await get().syncYouTube(c.channel.channelId, interactive, opts).catch(() => {});
    }
  },

  disconnectYouTube: () => {
    ytDisconnect();
    set({ ytConnected: false, status: "YouTube disconnected.", tone: "idle" });
  },

  // ---- Instagram ----
  addInstagram: async () => {
    set({ igBusy: true, status: "Connecting to Instagram...", tone: "idle" });
    try {
      await igConnect();
      set({ igConnected: true, status: "Finding Instagram accounts..." });
      const accounts = await listIgAccounts();
      if (accounts.length === 0) {
        set({
          status: "No Instagram Business/Creator accounts found on your Pages.",
          tone: "bad",
        });
        return;
      }
      const st = useStore.getState();
      for (const a of accounts) {
        const existing = st.integrations.instagram.find(
          (x) => x.account.igUserId === a.account.igUserId
        );
        if (!existing) {
          st.addIgAccount({
            account: { ...a.account, id: uid(), addedAt: new Date().toISOString() },
            snapshots: [a.snapshot],
            insights: [],
            topMedia: [],
          });
        }
        await get().syncInstagram(a.account.igUserId, false);
      }
      set({ status: `Connected ${accounts.length} Instagram account(s).`, tone: "good" });
    } catch (e: any) {
      set({ status: e?.message || "Could not connect Instagram.", tone: "bad" });
    } finally {
      set({ igBusy: false });
    }
  },

  syncInstagram: async (igUserId, interactive = true, opts = {}) => {
    set({ igBusy: true, status: "Syncing Instagram...", tone: "idle" });
    try {
      await ensureIg(interactive);
      set({ igConnected: true });
      const range = useStore.getState().integrations.rangeDays;
      // Snapshot + insights first (fast); the posts feed is enriched after.
      const [snapshot, insights] = await Promise.all([
        fetchIgSnapshot(igUserId),
        fetchIgInsights(igUserId, range),
      ]);
      const st = useStore.getState();
      st.pushIgSnapshot(igUserId, snapshot);
      st.setIgAccountData(igUserId, { insights, lastSyncedAt: new Date().toISOString() });

      // Media feed is best-effort: a failure here must not fail the whole sync.
      if (!opts.skipPosts) {
        try {
          const topMedia = await fetchIgTopMedia(igUserId);
          useStore.getState().setIgAccountData(igUserId, { topMedia });
        } catch {
          /* keep cached media */
        }
      }
      set({ status: "Instagram synced.", tone: "good" });
    } catch (e: any) {
      set({ status: e?.message || "Instagram sync failed.", tone: "bad" });
      throw e;
    } finally {
      set({ igBusy: false });
    }
  },

  syncAllInstagram: async (interactive = true, opts = {}) => {
    const accounts = useStore.getState().integrations.instagram;
    for (const a of accounts) {
      await get().syncInstagram(a.account.igUserId, interactive, opts).catch(() => {});
    }
  },

  disconnectInstagram: () => {
    igDisconnect();
    set({ igConnected: false, status: "Instagram disconnected.", tone: "idle" });
  },

  // Silent background refresh of stale accounts on app load. Never prompts.
  refreshStale: async () => {
    const now = Date.now();
    const { youtube, instagram } = useStore.getState().integrations;

    const staleYt = youtube.filter(
      (c) => !c.lastSyncedAt || now - new Date(c.lastSyncedAt).getTime() > STALE_MS
    );
    if (staleYt.length) {
      try {
        await ensureYt(false);
        set({ ytConnected: true });
        for (const c of staleYt) {
          await get().syncYouTube(c.channel.channelId, false).catch(() => {});
        }
      } catch {
        /* no valid session — leave cached data */
      }
    }

    const staleIg = instagram.filter(
      (a) => !a.lastSyncedAt || now - new Date(a.lastSyncedAt).getTime() > STALE_MS
    );
    if (staleIg.length && readMetaAppId()) {
      try {
        await ensureIg(false);
        set({ igConnected: true });
        for (const a of staleIg) {
          await get().syncInstagram(a.account.igUserId, false).catch(() => {});
        }
      } catch {
        /* no valid session — leave cached data */
      }
    }
  },
}));
