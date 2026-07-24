// YouTube integration (browser, Google Identity Services token client + Data /
// Analytics REST). Reuses the same OAuth client id as Drive; requires the
// "YouTube Data API v3" and "YouTube Analytics API" enabled in the project and
// the youtube.readonly + yt-analytics.readonly scopes on the consent screen.

import { effectiveClientId } from "../drive";
import type { YtAnalyticsPoint, YtChannel, YtStatSnapshot, YtVideo } from "../types";

const SCOPES = [
  "https://www.googleapis.com/auth/youtube.readonly",
  "https://www.googleapis.com/auth/yt-analytics.readonly",
].join(" ");

declare global {
  interface Window {
    google?: any;
  }
}

let tokenClient: any = null;
let accessToken = "";

export function ytIsConnected(): boolean {
  return !!accessToken;
}

export function ytDisconnect(): void {
  accessToken = "";
}

// Called when the OAuth client id changes so we rebuild against the new id.
export function ytResetClient(): void {
  tokenClient = null;
  accessToken = "";
}

function ensureTokenClient(): any {
  if (!window.google?.accounts?.oauth2) {
    throw new Error("Google Identity script not loaded yet. Refresh and retry.");
  }
  if (!tokenClient) {
    tokenClient = window.google.accounts.oauth2.initTokenClient({
      client_id: effectiveClientId(),
      scope: SCOPES,
      callback: () => {},
    });
  }
  return tokenClient;
}

// prompt: "" attempts a silent grant (session still valid); "consent
// select_account" lets the user pick a different Google/brand account.
export function ytConnect(prompt: "" | "consent select_account" = ""): Promise<string> {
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
        reject(new Error(resp.error_description || resp.error));
        return;
      }
      accessToken = String(resp?.access_token || "");
      if (!accessToken) {
        reject(new Error("No access token returned."));
        return;
      }
      resolve(accessToken);
    };
    try {
      client.requestAccessToken({ prompt });
    } catch (e) {
      reject(e as Error);
    }
  });
}

async function ytFetch(url: string): Promise<any> {
  if (!accessToken) throw new Error("Not connected to YouTube.");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  let res: Response;
  try {
    res = await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: controller.signal,
    });
  } catch (e: any) {
    throw new Error(
      e?.name === "AbortError" ? "YouTube request timed out." : "YouTube network error."
    );
  } finally {
    clearTimeout(timer);
  }
  if (res.status === 401) {
    accessToken = "";
    throw new Error("Google session expired. Reconnect YouTube.");
  }
  if (res.status === 429) throw new Error("YouTube rate limit reached. Try again shortly.");
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body?.error?.message || `YouTube API error (${res.status}).`);
  }
  return res.json();
}

const num = (v: any) => Number(v) || 0;
const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function rangeToDates(days: number): { startDate: string; endDate: string } {
  const end = new Date();
  const start = new Date(Date.now() - days * 86400000);
  return { startDate: ymd(start), endDate: ymd(end) };
}

export interface FetchedChannel {
  channel: Omit<YtChannel, "id" | "addedAt">;
  snapshot: YtStatSnapshot;
}

// Channels the authenticated account owns (usually one per brand account).
export async function fetchMyChannels(): Promise<FetchedChannel[]> {
  const data = await ytFetch(
    "https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&mine=true&maxResults=50"
  );
  const today = ymd(new Date());
  return (data?.items ?? []).map((it: any): FetchedChannel => ({
    channel: {
      channelId: it.id,
      title: it.snippet?.title || "YouTube channel",
      thumb: it.snippet?.thumbnails?.default?.url,
    },
    snapshot: {
      date: today,
      subscribers: num(it.statistics?.subscriberCount),
      totalViews: num(it.statistics?.viewCount),
      videoCount: num(it.statistics?.videoCount),
    },
  }));
}

export async function fetchChannelSnapshot(channelId: string): Promise<YtStatSnapshot> {
  const data = await ytFetch(
    `https://www.googleapis.com/youtube/v3/channels?part=statistics&id=${channelId}`
  );
  const it = data?.items?.[0];
  return {
    date: ymd(new Date()),
    subscribers: num(it?.statistics?.subscriberCount),
    totalViews: num(it?.statistics?.viewCount),
    videoCount: num(it?.statistics?.videoCount),
  };
}

export async function fetchChannelAnalytics(
  channelId: string,
  startDate: string,
  endDate: string
): Promise<YtAnalyticsPoint[]> {
  const metrics = [
    "views",
    "estimatedMinutesWatched",
    "averageViewDuration",
    "subscribersGained",
    "likes",
    "comments",
    "shares",
  ].join(",");
  const url =
    `https://youtubeanalytics.googleapis.com/v2/reports?ids=channel%3D%3D${channelId}` +
    `&startDate=${startDate}&endDate=${endDate}&metrics=${metrics}&dimensions=day&sort=day`;
  const data = await ytFetch(url);
  const rows: any[] = data?.rows ?? [];
  return rows.map((r) => ({
    day: String(r[0]),
    views: num(r[1]),
    minutesWatched: num(r[2]),
    avgViewDuration: num(r[3]),
    subsGained: num(r[4]),
    likes: num(r[5]),
    comments: num(r[6]),
    shares: num(r[7]),
  }));
}

export async function fetchTopVideos(
  channelId: string,
  startDate: string,
  endDate: string,
  max = 10
): Promise<YtVideo[]> {
  const url =
    `https://youtubeanalytics.googleapis.com/v2/reports?ids=channel%3D%3D${channelId}` +
    `&startDate=${startDate}&endDate=${endDate}&metrics=views,likes,comments&dimensions=video` +
    `&sort=-views&maxResults=${max}`;
  const data = await ytFetch(url);
  const rows: any[] = data?.rows ?? [];
  if (rows.length === 0) return [];

  const byId = new Map<string, YtVideo>();
  for (const r of rows) {
    const videoId = String(r[0]);
    byId.set(videoId, {
      videoId,
      title: videoId,
      views: num(r[1]),
      likes: num(r[2]),
      comments: num(r[3]),
    });
  }
  // Hydrate titles + thumbnails via the Data API.
  const ids = [...byId.keys()].join(",");
  try {
    const meta = await ytFetch(
      `https://www.googleapis.com/youtube/v3/videos?part=snippet&id=${ids}`
    );
    for (const it of meta?.items ?? []) {
      const v = byId.get(it.id);
      if (v) {
        v.title = it.snippet?.title || v.title;
        v.thumb = it.snippet?.thumbnails?.medium?.url || it.snippet?.thumbnails?.default?.url;
        v.publishedAt = it.snippet?.publishedAt;
      }
    }
  } catch {
    // Non-fatal — keep ids as titles if hydration fails.
  }
  return [...byId.values()].sort((a, b) => b.views - a.views);
}
