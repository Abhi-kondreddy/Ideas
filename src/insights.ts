// Shared scope filtering + aggregation for the connected-account analytics used
// by both the Dashboard and Analytics pages.
import type {
  IgAccountData,
  IntegrationsState,
  YtChannelData,
} from "./types";

// Scope values: "all" | "yt" | "ig" | `yt:<channelId>` | `ig:<igUserId>`
export type ScopeValue = string;

export interface ScopeOption {
  value: ScopeValue;
  label: string;
  icon: string;
}

export interface TopItem {
  id: string;
  title: string;
  thumb?: string;
  platform: "youtube" | "instagram";
  metric: number; // views (YT) or reach (IG)
  metricLabel: string;
  sub?: string;
  url?: string;
}

// A normalized "real" published post pulled from a connected account, used by
// the Posts page so it reflects actual data rather than only manual entries.
export interface LivePost {
  id: string;
  platform: "youtube" | "instagram";
  accountKey: string; // scope key, e.g. yt:<id> / ig:<id>
  accountName: string;
  title: string;
  thumb?: string;
  url?: string;
  publishedAt?: string; // ISO date
  views: number;
  likes: number;
  comments: number;
  shares: number;
  saves: number;
  reach: number;
}

export interface AccountSummary {
  key: string; // scope value for drilling in
  kind: "youtube" | "instagram";
  name: string;
  thumb?: string;
  color: string;
  audience: number; // subscribers or followers
  rangeMetric: number; // range views (YT) or reach (IG)
  lastSyncedAt?: string;
}

export interface Insights {
  connectedCount: number;
  hasData: boolean;
  audience: number;
  ytSubs: number;
  igFollowers: number;
  rangeViews: number; // YouTube views over range
  rangeReach: number; // Instagram reach over range
  subsGained: number;
  minutesWatched: number;
  igProfileViews: number;
  audienceDelta: number;
  dailySeries: { day: string; label: string; views: number; reach: number }[];
  audienceSeries: { day: string; label: string; audience: number }[];
  topContent: TopItem[];
  accounts: AccountSummary[];
}

const YT_COLOR = "#ff3b30";
const IG_COLOR = "#e1306c";

const latest = <T extends { date: string }>(arr: T[]): T | undefined =>
  arr.length ? [...arr].sort((a, b) => a.date.localeCompare(b.date)).at(-1) : undefined;

const latestUpTo = <T extends { date: string }>(arr: T[], day: string): T | undefined => {
  const eligible = arr.filter((x) => x.date <= day).sort((a, b) => a.date.localeCompare(b.date));
  return eligible.at(-1);
};

export function scopeOptions(integ: IntegrationsState): ScopeOption[] {
  const opts: ScopeOption[] = [{ value: "all", label: "All accounts", icon: "🌐" }];
  if (integ.youtube.length) opts.push({ value: "yt", label: "YouTube — all", icon: "▶️" });
  if (integ.instagram.length) opts.push({ value: "ig", label: "Instagram — all", icon: "📸" });
  for (const c of integ.youtube)
    opts.push({ value: `yt:${c.channel.channelId}`, label: c.channel.title, icon: "▶️" });
  for (const a of integ.instagram)
    opts.push({ value: `ig:${a.account.igUserId}`, label: `@${a.account.username}`, icon: "📸" });
  return opts;
}

// Returns "all" when the current scope no longer matches a connected account.
export function normalizeScope(integ: IntegrationsState, scope: ScopeValue): ScopeValue {
  const values = new Set(scopeOptions(integ).map((o) => o.value));
  return values.has(scope) ? scope : "all";
}

function channelsInScope(integ: IntegrationsState, scope: ScopeValue): YtChannelData[] {
  if (scope === "ig" || scope.startsWith("ig:")) return [];
  if (scope === "all" || scope === "yt") return integ.youtube;
  const id = scope.slice(3);
  return integ.youtube.filter((c) => c.channel.channelId === id);
}

function accountsInScope(integ: IntegrationsState, scope: ScopeValue): IgAccountData[] {
  if (scope === "yt" || scope.startsWith("yt:")) return [];
  if (scope === "all" || scope === "ig") return integ.instagram;
  const id = scope.slice(3);
  return integ.instagram.filter((a) => a.account.igUserId === id);
}

// Actual published posts across the current scope, newest first. Sourced from
// the videos/media each connected account returns.
export function livePosts(integ: IntegrationsState, scope: ScopeValue): LivePost[] {
  const yt = channelsInScope(integ, scope);
  const ig = accountsInScope(integ, scope);
  const out: LivePost[] = [];

  for (const c of yt)
    for (const v of c.topVideos)
      out.push({
        id: `yt-${v.videoId}`,
        platform: "youtube",
        accountKey: `yt:${c.channel.channelId}`,
        accountName: c.channel.title,
        title: v.title,
        thumb: v.thumb,
        url: `https://youtube.com/watch?v=${v.videoId}`,
        publishedAt: v.publishedAt?.slice(0, 10),
        views: v.views || 0,
        likes: v.likes || 0,
        comments: v.comments || 0,
        shares: 0,
        saves: 0,
        reach: 0,
      });

  for (const a of ig)
    for (const m of a.topMedia)
      out.push({
        id: `ig-${m.mediaId}`,
        platform: "instagram",
        accountKey: `ig:${a.account.igUserId}`,
        accountName: `@${a.account.username}`,
        title: m.caption || "(no caption)",
        thumb: m.thumb,
        url: m.permalink,
        publishedAt: m.timestamp?.slice(0, 10),
        views: 0,
        likes: m.likes || 0,
        comments: m.comments || 0,
        shares: 0,
        saves: m.saved || 0,
        reach: m.reach || 0,
      });

  return out.sort((a, b) => (b.publishedAt || "").localeCompare(a.publishedAt || ""));
}

export function aggregate(integ: IntegrationsState, scope: ScopeValue): Insights {
  const yt = channelsInScope(integ, scope);
  const ig = accountsInScope(integ, scope);

  const ytSubs = yt.reduce((s, c) => s + (latest(c.snapshots)?.subscribers || 0), 0);
  const igFollowers = ig.reduce((s, a) => s + (latest(a.snapshots)?.followers || 0), 0);
  const rangeViews = yt.reduce((s, c) => s + c.analytics.reduce((x, p) => x + p.views, 0), 0);
  const rangeReach = ig.reduce((s, a) => s + a.insights.reduce((x, p) => x + p.reach, 0), 0);
  const subsGained = yt.reduce((s, c) => s + c.analytics.reduce((x, p) => x + p.subsGained, 0), 0);
  const minutesWatched = yt.reduce((s, c) => s + c.analytics.reduce((x, p) => x + p.minutesWatched, 0), 0);
  const igProfileViews = ig.reduce((s, a) => s + a.insights.reduce((x, p) => x + p.profileViews, 0), 0);

  // Daily views (YT) + reach (IG).
  const dayMap = new Map<string, { views: number; reach: number }>();
  for (const c of yt)
    for (const p of c.analytics) {
      const e = dayMap.get(p.day) || { views: 0, reach: 0 };
      e.views += p.views;
      dayMap.set(p.day, e);
    }
  for (const a of ig)
    for (const p of a.insights) {
      const e = dayMap.get(p.day) || { views: 0, reach: 0 };
      e.reach += p.reach;
      dayMap.set(p.day, e);
    }
  const dailySeries = [...dayMap.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([day, v]) => ({ day, label: day.slice(5), views: v.views, reach: v.reach }));

  // Combined audience over time (from dated snapshots).
  const snapDates = new Set<string>();
  yt.forEach((c) => c.snapshots.forEach((s) => snapDates.add(s.date)));
  ig.forEach((a) => a.snapshots.forEach((s) => snapDates.add(s.date)));
  const audienceSeries = [...snapDates]
    .sort()
    .map((day) => {
      let audience = 0;
      for (const c of yt) audience += latestUpTo(c.snapshots, day)?.subscribers || 0;
      for (const a of ig) audience += latestUpTo(a.snapshots, day)?.followers || 0;
      return { day, label: day.slice(5), audience };
    });
  const audienceDelta =
    audienceSeries.length >= 2
      ? audienceSeries[audienceSeries.length - 1].audience - audienceSeries[0].audience
      : 0;

  // Top content across the scope (common metric = views/reach).
  const topContent: TopItem[] = [];
  for (const c of yt)
    for (const v of c.topVideos)
      topContent.push({
        id: `yt-${v.videoId}`,
        title: v.title,
        thumb: v.thumb,
        platform: "youtube",
        metric: v.views,
        metricLabel: "views",
        sub: `${c.channel.title}`,
        url: `https://youtube.com/watch?v=${v.videoId}`,
      });
  for (const a of ig)
    for (const m of a.topMedia)
      topContent.push({
        id: `ig-${m.mediaId}`,
        title: m.caption || "(no caption)",
        thumb: m.thumb,
        platform: "instagram",
        metric: m.reach || m.likes + m.comments,
        metricLabel: m.reach ? "reach" : "interactions",
        sub: `@${a.account.username}`,
        url: m.permalink,
      });
  topContent.sort((x, y) => y.metric - x.metric);

  // Per-account comparison rows.
  const accounts: AccountSummary[] = [
    ...yt.map((c) => ({
      key: `yt:${c.channel.channelId}`,
      kind: "youtube" as const,
      name: c.channel.title,
      thumb: c.channel.thumb,
      color: YT_COLOR,
      audience: latest(c.snapshots)?.subscribers || 0,
      rangeMetric: c.analytics.reduce((x, p) => x + p.views, 0),
      lastSyncedAt: c.lastSyncedAt,
    })),
    ...ig.map((a) => ({
      key: `ig:${a.account.igUserId}`,
      kind: "instagram" as const,
      name: `@${a.account.username}`,
      thumb: a.account.profilePic,
      color: IG_COLOR,
      audience: latest(a.snapshots)?.followers || 0,
      rangeMetric: a.insights.reduce((x, p) => x + p.reach, 0),
      lastSyncedAt: a.lastSyncedAt,
    })),
  ].sort((a, b) => b.audience - a.audience);

  return {
    connectedCount: integ.youtube.length + integ.instagram.length,
    hasData: yt.length + ig.length > 0,
    audience: ytSubs + igFollowers,
    ytSubs,
    igFollowers,
    rangeViews,
    rangeReach,
    subsGained,
    minutesWatched,
    igProfileViews,
    audienceDelta,
    dailySeries,
    audienceSeries,
    topContent,
    accounts,
  };
}
