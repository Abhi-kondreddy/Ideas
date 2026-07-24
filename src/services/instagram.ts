// Instagram integration (browser, Facebook Login JS SDK + Graph API).
// Requires a Meta app (Business type) with Facebook Login + Instagram Graph API,
// each IG account being a Professional (Business/Creator) account linked to a
// Facebook Page the user manages. The app can run in Development mode as long
// as the user is added as an app Tester/Admin.

import type { IgAccount, IgInsightPoint, IgMedia, IgStatSnapshot } from "../types";

const GRAPH_VERSION = "v21.0";
const PREFS_KEY = "creator-os-meta-prefs-v1";
const SCOPES = "instagram_basic,instagram_manage_insights,pages_show_list,pages_read_engagement";

declare global {
  interface Window {
    FB?: any;
  }
}

let userToken = "";
let fbInitAppId = "";

export function readMetaAppId(): string {
  try {
    const p = JSON.parse(localStorage.getItem(PREFS_KEY) || "{}");
    return String(p.appId || "");
  } catch {
    return "";
  }
}

export function setMetaAppId(id: string): void {
  localStorage.setItem(PREFS_KEY, JSON.stringify({ appId: id.trim() }));
  // Force re-init against the new app id on next connect.
  fbInitAppId = "";
  userToken = "";
}

export function igIsConnected(): boolean {
  return !!userToken;
}

export function igDisconnect(): void {
  userToken = "";
}

function loadSdk(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (window.FB) return resolve();
    let tries = 0;
    const t = setInterval(() => {
      if (window.FB) {
        clearInterval(t);
        resolve();
      } else if (++tries > 100) {
        clearInterval(t);
        reject(new Error("Facebook SDK failed to load. Check your connection and refresh."));
      }
    }, 100);
  });
}

async function ensureFb(): Promise<void> {
  const appId = readMetaAppId();
  if (!appId) throw new Error("Enter your Meta App ID first.");
  await loadSdk();
  if (fbInitAppId !== appId) {
    window.FB.init({ appId, cookie: true, xfbml: false, version: GRAPH_VERSION });
    fbInitAppId = appId;
  }
}

// Interactive login (account chooser). Also used to (re)acquire a token.
export async function igConnect(): Promise<string> {
  await ensureFb();
  return new Promise((resolve, reject) => {
    window.FB.login(
      (resp: any) => {
        const token = resp?.authResponse?.accessToken;
        if (token) {
          userToken = token;
          resolve(token);
        } else {
          reject(new Error("Instagram login was cancelled or not authorized."));
        }
      },
      { scope: SCOPES, return_scopes: true }
    );
  });
}

// Silent token if the Facebook session is still active (used on app open).
export async function igConnectSilent(): Promise<boolean> {
  await ensureFb();
  return new Promise((resolve) => {
    window.FB.getLoginStatus((resp: any) => {
      const token = resp?.authResponse?.accessToken;
      if (resp?.status === "connected" && token) {
        userToken = token;
        resolve(true);
      } else {
        resolve(false);
      }
    });
  });
}

const num = (v: any) => Number(v) || 0;
const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

async function graph(path: string, params: Record<string, string | number>): Promise<any> {
  if (!userToken) throw new Error("Not connected to Instagram.");
  const url = new URL(`https://graph.facebook.com/${GRAPH_VERSION}/${path}`);
  Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, String(v)));
  url.searchParams.set("access_token", userToken);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  let res: Response;
  try {
    res = await fetch(url.toString(), { signal: controller.signal });
  } catch (e: any) {
    throw new Error(
      e?.name === "AbortError" ? "Instagram request timed out." : "Instagram network error."
    );
  } finally {
    clearTimeout(timer);
  }

  const data = await res.json().catch(() => ({}));
  if (data?.error) {
    if (data.error.code === 190) userToken = ""; // token expired/invalid
    throw new Error(data.error.message || "Instagram API error.");
  }
  // Graph can return non-2xx with a non-JSON body; don't let that masquerade
  // as "no data".
  if (!res.ok) {
    if (res.status === 429) throw new Error("Instagram rate limit reached. Try again shortly.");
    throw new Error(`Instagram API error (${res.status}).`);
  }
  return data;
}

export interface FetchedIgAccount {
  account: Omit<IgAccount, "id" | "addedAt">;
  snapshot: IgStatSnapshot;
}

// Enumerate every IG business account reachable from the managed Pages.
export async function listIgAccounts(): Promise<FetchedIgAccount[]> {
  const data = await graph("me/accounts", {
    fields:
      "name,instagram_business_account{id,username,name,profile_picture_url,followers_count,media_count}",
    limit: 100,
  });
  const today = ymd(new Date());
  const out: FetchedIgAccount[] = [];
  for (const page of data?.data ?? []) {
    const ig = page.instagram_business_account;
    if (!ig?.id) continue;
    out.push({
      account: {
        igUserId: ig.id,
        username: ig.username || "instagram",
        name: ig.name,
        profilePic: ig.profile_picture_url,
        pageId: page.id,
      },
      snapshot: {
        date: today,
        followers: num(ig.followers_count),
        mediaCount: num(ig.media_count),
      },
    });
  }
  return out;
}

export async function fetchIgSnapshot(igUserId: string): Promise<IgStatSnapshot> {
  const data = await graph(igUserId, { fields: "followers_count,media_count" });
  return {
    date: ymd(new Date()),
    followers: num(data?.followers_count),
    mediaCount: num(data?.media_count),
  };
}

// Account insights: reach + profile views per day. IG caps the day period to
// ~30 days per call, so we clamp the requested range.
export async function fetchIgInsights(igUserId: string, days: number): Promise<IgInsightPoint[]> {
  const until = Math.floor(Date.now() / 1000);
  const since = until - Math.min(days, 30) * 86400;
  const byDay = new Map<string, IgInsightPoint>();
  const ingest = (metric: string, key: keyof IgInsightPoint) => (series: any) => {
    if (series?.name !== metric) return;
    for (const v of series?.values ?? []) {
      const day = String(v.end_time || "").slice(0, 10);
      if (!day) continue;
      const cur = byDay.get(day) || { day, reach: 0, profileViews: 0, accountsEngaged: 0 };
      (cur[key] as number) = num(v.value);
      byDay.set(day, cur);
    }
  };
  try {
    const data = await graph(`${igUserId}/insights`, {
      metric: "reach,profile_views",
      period: "day",
      since,
      until,
    });
    (data?.data ?? []).forEach(ingest("reach", "reach"));
    (data?.data ?? []).forEach(ingest("profile_views", "profileViews"));
  } catch {
    // Fall back to reach only if the combined metric set is rejected.
    try {
      const data = await graph(`${igUserId}/insights`, {
        metric: "reach",
        period: "day",
        since,
        until,
      });
      (data?.data ?? []).forEach(ingest("reach", "reach"));
    } catch {
      // No insights available (e.g. brand-new account) — return empty.
    }
  }
  return [...byDay.values()].sort((a, b) => a.day.localeCompare(b.day));
}

export async function fetchIgTopMedia(igUserId: string, max = 50): Promise<IgMedia[]> {
  const data = await graph(`${igUserId}/media`, {
    fields:
      "caption,media_type,permalink,thumbnail_url,media_url,timestamp,like_count,comments_count",
    limit: 50,
  });
  const items: any[] = data?.data ?? [];
  const base: IgMedia[] = items.map((m) => ({
    mediaId: m.id,
    caption: m.caption,
    mediaType: m.media_type,
    permalink: m.permalink,
    thumb: m.thumbnail_url || m.media_url,
    timestamp: m.timestamp,
    likes: num(m.like_count),
    comments: num(m.comments_count),
    reach: 0,
    saved: 0,
  }));

  // Fast path: rank by interactions first (already in media payload), then only
  // enrich the top set with extra reach/saved calls to avoid 50+ API requests.
  const ranked = [...base].sort((a, b) => b.likes + b.comments - (a.likes + a.comments));
  const enrichCount = Math.min(max, 15);
  const enrichTargets = ranked.slice(0, enrichCount);

  await Promise.all(
    enrichTargets.map(async (m) => {
      try {
        const ins = await graph(`${m.mediaId}/insights`, { metric: "reach,saved" });
        for (const s of ins?.data ?? []) {
          const val = num(s?.values?.[0]?.value);
          if (s.name === "reach") m.reach = val;
          if (s.name === "saved") m.saved = val;
        }
      } catch {
        // Per-media insights can fail for some media types; leave defaults.
      }
    })
  );

  return ranked.slice(0, max);
}
