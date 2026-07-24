import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  Youtube,
  Instagram,
  Plus,
  RefreshCw,
  Trash2,
  Users,
  Eye,
  Clock,
  UserPlus,
  Heart,
  MessageCircle,
  Bookmark,
  ExternalLink,
  ChevronDown,
  AlertTriangle,
  Layers,
} from "lucide-react";
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Line,
  LineChart,
  Legend,
} from "recharts";
import { useStore } from "../store/useStore";
import { useIntegrations } from "../store/useIntegrations";
import { fmt } from "../lib";
import type {
  IgAccountData,
  IntegrationRange,
  YtChannelData,
} from "../types";

const RANGES: IntegrationRange[] = [7, 28, 90];

const latest = <T extends { date: string }>(arr: T[]): T | undefined =>
  arr.length ? [...arr].sort((a, b) => a.date.localeCompare(b.date)).at(-1) : undefined;

const sinceLabel = (iso?: string): string => {
  if (!iso) return "never";
  const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
};

const watchTime = (mins: number): string => {
  if (mins >= 60) return `${fmt(Math.round(mins / 60))} h`;
  return `${fmt(mins)} min`;
};

export default function Integrations() {
  const integrations = useStore((s) => s.integrations);
  const setRange = useStore((s) => s.setIntegrationsRange);
  const removeYtChannel = useStore((s) => s.removeYtChannel);
  const removeIgAccount = useStore((s) => s.removeIgAccount);

  const ui = useIntegrations();
  const { youtube, instagram, rangeDays } = integrations;

  // Silent background refresh of stale accounts when the page opens.
  useEffect(() => {
    if (youtube.length || instagram.length) ui.refreshStale();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const rangeSyncTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const changeRange = (r: IntegrationRange) => {
    setRange(r);
    // Debounce the network sync so rapidly toggling range chips doesn't fire a
    // burst of requests. A range switch only affects analytics/insights, so
    // skip the heavy posts feed refetch.
    if (rangeSyncTimer.current) clearTimeout(rangeSyncTimer.current);
    rangeSyncTimer.current = setTimeout(() => {
      ui.syncAllYouTube(false, { skipPosts: true });
      ui.syncAllInstagram(false, { skipPosts: true });
    }, 500);
  };

  // ---- consolidated numbers ----
  const totals = useMemo(() => {
    const ytSubs = youtube.reduce((s, c) => s + (latest(c.snapshots)?.subscribers || 0), 0);
    const igFollowers = instagram.reduce((s, a) => s + (latest(a.snapshots)?.followers || 0), 0);
    const ytViews = youtube.reduce((s, c) => s + c.analytics.reduce((x, p) => x + p.views, 0), 0);
    const igReach = instagram.reduce((s, a) => s + a.insights.reduce((x, p) => x + p.reach, 0), 0);
    return { ytSubs, igFollowers, audience: ytSubs + igFollowers, ytViews, igReach };
  }, [youtube, instagram]);

  const comboSeries = useMemo(() => {
    const map = new Map<string, { day: string; ytViews: number; igReach: number }>();
    for (const c of youtube)
      for (const p of c.analytics) {
        const e = map.get(p.day) || { day: p.day, ytViews: 0, igReach: 0 };
        e.ytViews += p.views;
        map.set(p.day, e);
      }
    for (const a of instagram)
      for (const p of a.insights) {
        const e = map.get(p.day) || { day: p.day, ytViews: 0, igReach: 0 };
        e.igReach += p.reach;
        map.set(p.day, e);
      }
    return [...map.values()]
      .sort((a, b) => a.day.localeCompare(b.day))
      .map((d) => ({ ...d, label: d.day.slice(5) }));
  }, [youtube, instagram]);

  const hasAny = youtube.length > 0 || instagram.length > 0;
  const busy = ui.ytBusy || ui.igBusy;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">Integrations</h1>
          <p className="mt-1 text-white/50">
            Connect your YouTube channels and Instagram accounts for live, consolidated stats.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-white/[0.03] p-1">
            {RANGES.map((r) => (
              <button
                key={r}
                onClick={() => changeRange(r)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                  rangeDays === r
                    ? "bg-gradient-to-r from-fuchsia-500/30 to-cyan-400/20 text-white"
                    : "text-white/55 hover:text-white"
                }`}
              >
                {r}d
              </button>
            ))}
          </div>
          {hasAny && (
            <button
              className="btn-ghost !py-1.5 !text-xs"
              disabled={busy}
              onClick={() => {
                ui.syncAllYouTube(true);
                ui.syncAllInstagram(true);
              }}
            >
              <RefreshCw size={14} className={busy ? "animate-spin" : ""} /> Sync all
            </button>
          )}
        </div>
      </div>

      {ui.status && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-sm ${
            ui.tone === "bad"
              ? "border-rose-500/30 bg-rose-500/10 text-rose-200"
              : ui.tone === "good"
              ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-200"
              : "border-white/10 bg-white/[0.03] text-white/60"
          }`}
        >
          {ui.status}
        </div>
      )}

      {/* Consolidated */}
      {hasAny && (
        <motion.div className="card" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}>
          <div className="mb-4 flex items-center gap-2">
            <Layers size={18} className="text-violet-300" />
            <h3 className="font-display text-lg font-semibold text-white">Consolidated</h3>
            <span className="chip border-white/10 text-white/40">
              {youtube.length + instagram.length} account(s)
            </span>
          </div>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Consolidated label="Total Audience" value={fmt(totals.audience)} accent="#a855f7" />
            <Consolidated label="YouTube Subs" value={fmt(totals.ytSubs)} accent="#ff3b30" />
            <Consolidated label="Instagram Followers" value={fmt(totals.igFollowers)} accent="#e1306c" />
            <Consolidated
              label={`Reach + Views (${rangeDays}d)`}
              value={fmt(totals.ytViews + totals.igReach)}
              accent="#22d3ee"
            />
          </div>

          {comboSeries.length > 1 && (
            <div className="mt-5 h-56">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={comboSeries}>
                  <XAxis dataKey="label" stroke="#ffffff40" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis stroke="#ffffff40" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => fmt(Number(v))} />
                  <Tooltip contentStyle={{ background: "#12121f", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 12 }} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Line type="monotone" dataKey="ytViews" name="YouTube views" stroke="#ff3b30" strokeWidth={2.5} dot={false} />
                  <Line type="monotone" dataKey="igReach" name="Instagram reach" stroke="#e1306c" strokeWidth={2.5} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </motion.div>
      )}

      {/* YouTube */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-white">
            <Youtube size={20} className="text-[#ff3b30]" /> YouTube
            <span className="chip border-white/10 text-white/40">{youtube.length}</span>
          </h2>
          <button className="btn-primary !py-1.5 !text-xs" disabled={ui.ytBusy} onClick={ui.addYouTube}>
            <Plus size={14} /> Add channel
          </button>
        </div>
        {youtube.length === 0 ? (
          <div className="card text-center text-sm text-white/40">
            No channels connected. Click "Add channel" and sign in with the Google account that owns it.
          </div>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {youtube.map((c) => (
              <YouTubeCard
                key={c.channel.channelId}
                data={c}
                rangeDays={rangeDays}
                busy={ui.ytBusy}
                onSync={() => ui.syncYouTube(c.channel.channelId, true)}
                onRemove={() => {
                  if (confirm(`Remove "${c.channel.title}" from integrations?`))
                    removeYtChannel(c.channel.channelId);
                }}
              />
            ))}
          </div>
        )}
      </section>

      {/* Instagram */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-white">
            <Instagram size={20} className="text-[#e1306c]" /> Instagram
            <span className="chip border-white/10 text-white/40">{instagram.length}</span>
          </h2>
          <button className="btn-primary !py-1.5 !text-xs" disabled={ui.igBusy} onClick={ui.addInstagram}>
            <UserPlus size={14} /> Connect Instagram
          </button>
        </div>

        <div className="card">
          <label className="label">Meta App ID</label>
          <input
            className="input"
            value={ui.metaAppId}
            onChange={(e) => ui.setMetaAppId(e.target.value)}
            placeholder="Your Meta (Facebook) app ID"
          />
          <p className="mt-1.5 text-xs text-white/40">
            Required once. Create a Meta app (Business type) with Facebook Login + Instagram Graph API,
            add yourself as a Tester, and add <b>http://localhost:5273</b> to the allowed domains.
          </p>
        </div>

        {instagram.length === 0 ? (
          <div className="card text-center text-sm text-white/40">
            No Instagram accounts connected. Enter your Meta App ID, then connect. Accounts must be
            Business/Creator profiles linked to a Facebook Page.
          </div>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {instagram.map((a) => (
              <InstagramCard
                key={a.account.igUserId}
                data={a}
                rangeDays={rangeDays}
                busy={ui.igBusy}
                onSync={() => ui.syncInstagram(a.account.igUserId, true)}
                onRemove={() => {
                  if (confirm(`Remove @${a.account.username} from integrations?`))
                    removeIgAccount(a.account.igUserId);
                }}
              />
            ))}
          </div>
        )}
      </section>

      <SetupGuide />
    </div>
  );
}

function Consolidated({ label, value, accent }: { label: string; value: string; accent: string }) {
  return (
    <div className="relative overflow-hidden rounded-xl border border-white/10 bg-white/[0.03] p-3">
      <div className="pointer-events-none absolute -right-6 -top-6 h-20 w-20 rounded-full opacity-25 blur-2xl" style={{ background: accent }} />
      <div className="text-[10px] font-semibold uppercase tracking-wider text-white/40">{label}</div>
      <div className="mt-1 font-display text-2xl font-bold text-white">{value}</div>
    </div>
  );
}

function MiniStat({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-lg border border-white/10 bg-white/[0.03] p-2">
      <div className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-white/40">
        {icon} {label}
      </div>
      <div className="mt-0.5 font-display text-sm font-bold text-white">{value}</div>
    </div>
  );
}

function YouTubeCard({
  data,
  rangeDays,
  busy,
  onSync,
  onRemove,
}: {
  data: YtChannelData;
  rangeDays: number;
  busy: boolean;
  onSync: () => void;
  onRemove: () => void;
}) {
  const snap = latest(data.snapshots);
  const rangeViews = data.analytics.reduce((s, p) => s + p.views, 0);
  const minutes = data.analytics.reduce((s, p) => s + p.minutesWatched, 0);
  const subsGained = data.analytics.reduce((s, p) => s + p.subsGained, 0);
  const spark = data.snapshots.map((s) => ({ date: s.date.slice(5), v: s.subscribers }));

  return (
    <motion.div className="card" layout initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
      <div className="mb-3 flex items-start gap-3">
        {data.channel.thumb ? (
          <img src={data.channel.thumb} alt="" className="h-11 w-11 rounded-full" />
        ) : (
          <div className="grid h-11 w-11 place-items-center rounded-full bg-[#ff3b30]/20 text-[#ff3b30]">
            <Youtube size={20} />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="truncate font-display text-base font-semibold text-white">{data.channel.title}</div>
          <div className="text-xs text-white/40">Synced {sinceLabel(data.lastSyncedAt)}</div>
        </div>
        <div className="flex items-center gap-1">
          <button className="btn-ghost !px-2 !py-1.5" title="Sync now" disabled={busy} onClick={onSync}>
            <RefreshCw size={14} className={busy ? "animate-spin" : ""} />
          </button>
          <button className="text-white/30 transition hover:text-rose-400" title="Remove" onClick={onRemove}>
            <Trash2 size={15} />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <MiniStat icon={<Users size={11} />} label="Subs" value={fmt(snap?.subscribers || 0)} />
        <MiniStat icon={<Eye size={11} />} label="Total views" value={fmt(snap?.totalViews || 0)} />
        <MiniStat icon={<Eye size={11} />} label={`Views ${rangeDays}d`} value={fmt(rangeViews)} />
        <MiniStat icon={<Clock size={11} />} label="Watch time" value={watchTime(minutes)} />
      </div>

      <div className="mt-2 flex items-center justify-between text-xs text-white/50">
        <span>Subscribers trend</span>
        <span className={subsGained >= 0 ? "text-emerald-300" : "text-rose-300"}>
          {subsGained >= 0 ? "+" : ""}{fmt(subsGained)} in {rangeDays}d
        </span>
      </div>
      {spark.length > 1 && (
        <div className="mt-1 h-12">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={spark}>
              <defs>
                <linearGradient id={`yt-${data.channel.channelId}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#ff3b30" stopOpacity={0.5} />
                  <stop offset="100%" stopColor="#ff3b30" stopOpacity={0} />
                </linearGradient>
              </defs>
              <Area type="monotone" dataKey="v" stroke="#ff3b30" strokeWidth={2} fill={`url(#yt-${data.channel.channelId})`} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}

      {data.topVideos.length > 0 && (
        <div className="mt-3">
          <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-white/40">Top videos ({rangeDays}d)</div>
          <div className="space-y-1.5">
            {data.topVideos.slice(0, 5).map((v) => (
              <div key={v.videoId} className="flex items-center gap-2 text-xs">
                {v.thumb && <img src={v.thumb} alt="" className="h-7 w-12 rounded object-cover" />}
                <span className="min-w-0 flex-1 truncate text-white/75">{v.title}</span>
                <span className="shrink-0 text-white/50">{fmt(v.views)} views</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </motion.div>
  );
}

function InstagramCard({
  data,
  rangeDays,
  busy,
  onSync,
  onRemove,
}: {
  data: IgAccountData;
  rangeDays: number;
  busy: boolean;
  onSync: () => void;
  onRemove: () => void;
}) {
  const snap = latest(data.snapshots);
  const reach = data.insights.reduce((s, p) => s + p.reach, 0);
  const profileViews = data.insights.reduce((s, p) => s + p.profileViews, 0);
  const spark = data.snapshots.map((s) => ({ date: s.date.slice(5), v: s.followers }));

  return (
    <motion.div className="card" layout initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
      <div className="mb-3 flex items-start gap-3">
        {data.account.profilePic ? (
          <img src={data.account.profilePic} alt="" className="h-11 w-11 rounded-full" />
        ) : (
          <div className="grid h-11 w-11 place-items-center rounded-full bg-[#e1306c]/20 text-[#e1306c]">
            <Instagram size={20} />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="truncate font-display text-base font-semibold text-white">@{data.account.username}</div>
          <div className="text-xs text-white/40">Synced {sinceLabel(data.lastSyncedAt)}</div>
        </div>
        <div className="flex items-center gap-1">
          <button className="btn-ghost !px-2 !py-1.5" title="Sync now" disabled={busy} onClick={onSync}>
            <RefreshCw size={14} className={busy ? "animate-spin" : ""} />
          </button>
          <button className="text-white/30 transition hover:text-rose-400" title="Remove" onClick={onRemove}>
            <Trash2 size={15} />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <MiniStat icon={<Users size={11} />} label="Followers" value={fmt(snap?.followers || 0)} />
        <MiniStat icon={<Layers size={11} />} label="Posts" value={fmt(snap?.mediaCount || 0)} />
        <MiniStat icon={<Eye size={11} />} label={`Reach ${rangeDays}d`} value={fmt(reach)} />
        <MiniStat icon={<Eye size={11} />} label="Profile views" value={fmt(profileViews)} />
      </div>

      {spark.length > 1 && (
        <div className="mt-3 h-12">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={spark}>
              <defs>
                <linearGradient id={`ig-${data.account.igUserId}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#e1306c" stopOpacity={0.5} />
                  <stop offset="100%" stopColor="#e1306c" stopOpacity={0} />
                </linearGradient>
              </defs>
              <Area type="monotone" dataKey="v" stroke="#e1306c" strokeWidth={2} fill={`url(#ig-${data.account.igUserId})`} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}

      {data.topMedia.length > 0 && (
        <div className="mt-3">
          <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-white/40">Top posts</div>
          <div className="space-y-1.5">
            {data.topMedia.slice(0, 5).map((m) => (
              <a
                key={m.mediaId}
                href={m.permalink}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 text-xs transition hover:opacity-80"
              >
                {m.thumb && <img src={m.thumb} alt="" className="h-9 w-9 rounded object-cover" />}
                <span className="min-w-0 flex-1 truncate text-white/75">{m.caption || "(no caption)"}</span>
                <span className="flex shrink-0 items-center gap-2 text-white/50">
                  <span className="inline-flex items-center gap-0.5"><Heart size={11} /> {fmt(m.likes)}</span>
                  <span className="inline-flex items-center gap-0.5"><MessageCircle size={11} /> {fmt(m.comments)}</span>
                  {m.saved > 0 && <span className="inline-flex items-center gap-0.5"><Bookmark size={11} /> {fmt(m.saved)}</span>}
                </span>
              </a>
            ))}
          </div>
        </div>
      )}
    </motion.div>
  );
}

function SetupGuide() {
  const [open, setOpen] = useState(false);
  return (
    <div className="card">
      <button className="flex w-full items-center justify-between" onClick={() => setOpen((o) => !o)}>
        <span className="font-display text-base font-semibold text-white">Setup & how automation works</span>
        <ChevronDown size={18} className={`text-white/40 transition ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="mt-4 space-y-4 text-sm text-white/60">
          <div className="flex items-start gap-2 rounded-xl border border-amber-400/25 bg-amber-400/[0.06] p-3 text-amber-200/90">
            <AlertTriangle size={16} className="mt-0.5 shrink-0" />
            <span>
              This is a client-side app, so data refreshes when you open it or press Sync. Access tokens
              last about an hour; if a sync asks you to sign in again, that's expected. There's no
              background sync while the app is closed.
            </span>
          </div>

          <div>
            <div className="mb-1 font-semibold text-white/80">YouTube (Google)</div>
            <ul className="list-inside list-disc space-y-1">
              <li>In your Google Cloud project, enable <b>YouTube Data API v3</b> and <b>YouTube Analytics API</b>.</li>
              <li>Add scopes <code>youtube.readonly</code> and <code>yt-analytics.readonly</code> to the OAuth consent screen (reuses your Drive client ID).</li>
              <li>Click <b>Add channel</b> and pick the Google/brand account that owns each channel (one at a time).</li>
            </ul>
          </div>

          <div>
            <div className="mb-1 font-semibold text-white/80">Instagram (Meta)</div>
            <ol className="list-inside list-decimal space-y-1">
              <li>Go to developers.facebook.com and create an app of type <b>Business</b>.</li>
              <li>Add products <b>Facebook Login</b> and <b>Instagram Graph API</b>.</li>
              <li>Add <b>http://localhost:5273</b> to Facebook Login allowed domains, and set App Domains.</li>
              <li>Under App Roles, add yourself as <b>Admin/Tester</b> so it works in Development mode.</li>
              <li>Make sure each Instagram account is a <b>Professional (Business/Creator)</b> account linked to a Facebook Page.</li>
              <li>Paste the <b>App ID</b> above, then click <b>Connect Instagram</b> — all managed accounts are added at once.</li>
            </ol>
            <div className="mt-1.5 inline-flex items-center gap-1 text-xs text-cyan-300">
              <ExternalLink size={12} /> developers.facebook.com
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
