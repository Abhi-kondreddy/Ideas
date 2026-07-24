import { useState } from "react";
import { motion } from "framer-motion";
import {
  Plus,
  Trash2,
  Heart,
  MessageCircle,
  Share2,
  Bookmark,
  Eye,
  Radio,
  ExternalLink,
  Youtube,
  Instagram,
  RefreshCw,
} from "lucide-react";
import Modal from "../components/Modal";
import PillarBadge from "../components/PillarBadge";
import { useStore } from "../store/useStore";
import { useIntegrations } from "../store/useIntegrations";
import { livePosts, scopeOptions, normalizeScope, type LivePost } from "../insights";
import {
  engagementRate,
  fmt,
  pillarById,
  platformIcon,
  platformName,
  formatName,
  firstFormatId,
} from "../lib";

type SortKey = "recent" | "views" | "likes" | "engagement";
type Post = ReturnType<typeof useStore.getState>["posts"][number];

// For synced posts, "views" falls back to reach (Instagram has no view count),
// and "engagement" sums all interactions across platforms.
function sortLive(list: LivePost[], sortBy: SortKey): LivePost[] {
  const metric = (p: LivePost) => {
    if (sortBy === "views") return p.views || p.reach;
    if (sortBy === "likes") return p.likes;
    if (sortBy === "engagement") return p.likes + p.comments + p.saves + p.shares;
    return 0;
  };
  return [...list].sort((a, b) =>
    sortBy === "recent"
      ? (b.publishedAt || "").localeCompare(a.publishedAt || "")
      : metric(b) - metric(a)
  );
}

function sortManual(list: Post[], sortBy: SortKey): Post[] {
  const metric = (p: Post) => {
    if (sortBy === "views") return p.kpis.views || p.kpis.reach;
    if (sortBy === "likes") return p.kpis.likes;
    if (sortBy === "engagement")
      return p.kpis.likes + p.kpis.comments + p.kpis.saves + p.kpis.shares;
    return 0;
  };
  return [...list].sort((a, b) =>
    sortBy === "recent"
      ? b.publishedAt.localeCompare(a.publishedAt)
      : metric(b) - metric(a)
  );
}

export default function Posts() {
  const { posts, pillars, platforms, integrations, addPost, removePost, setPage } = useStore();
  const scopeRaw = useIntegrations((s) => s.scope);
  const setScope = useIntegrations((s) => s.setScope);
  const syncAll = async () => {
    await useIntegrations.getState().syncAllYouTube(false);
    await useIntegrations.getState().syncAllInstagram(false);
  };

  const scope = normalizeScope(integrations, scopeRaw);
  const options = scopeOptions(integrations);
  const live = integrations.youtube.length + integrations.instagram.length > 0;

  const [sortBy, setSortBy] = useState<SortKey>("recent");
  const liveFeed = live ? sortLive(livePosts(integrations, scope), sortBy) : [];

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    title: "",
    pillarId: pillars[0]?.id ?? "",
    platform: platforms[0]?.id ?? "",
    format: firstFormatId(platforms, platforms[0]?.id),
    url: "",
    publishedAt: new Date().toISOString().slice(0, 10),
    views: "",
    likes: "",
    comments: "",
    shares: "",
    saves: "",
    reach: "",
  });

  const submit = () => {
    if (!form.title.trim()) return;
    addPost({
      title: form.title.trim(),
      pillarId: form.pillarId,
      platform: form.platform,
      format: form.format,
      url: form.url || undefined,
      publishedAt: form.publishedAt,
      kpis: {
        views: Number(form.views) || 0,
        likes: Number(form.likes) || 0,
        comments: Number(form.comments) || 0,
        shares: Number(form.shares) || 0,
        saves: Number(form.saves) || 0,
        reach: Number(form.reach) || 0,
      },
    });
    setForm({ ...form, title: "", url: "", views: "", likes: "", comments: "", shares: "", saves: "", reach: "" });
    setOpen(false);
  };

  const sorted = sortManual(posts, sortBy);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">Published Posts</h1>
          <p className="mt-1 text-white/50">
            {live
              ? "All-time posts synced from your connected accounts, plus anything you log manually."
              : "Log performance and learn what works."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {live && (
            <select
              className="input w-auto"
              value={scope}
              onChange={(e) => setScope(e.target.value)}
              aria-label="Filter by account"
              title="Filter posts by platform or account"
            >
              {options.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.icon} {o.label}
                </option>
              ))}
            </select>
          )}
          <select
            className="input w-auto"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortKey)}
            aria-label="Sort posts"
            title="Sort posts"
          >
            <option value="recent">Most recent</option>
            <option value="views">Most views / reach</option>
            <option value="likes">Most likes</option>
            <option value="engagement">Most engaging</option>
          </select>
          <button className="btn-primary" onClick={() => setOpen(true)}>
            <Plus size={16} /> Log Post
          </button>
        </div>
      </div>

      {!live && (
        <button
          onClick={() => setPage("integrations")}
          className="flex w-full items-center gap-2 rounded-xl border border-dashed border-white/15 bg-white/[0.02] px-4 py-2.5 text-left text-sm text-white/50 transition hover:border-white/30 hover:text-white/80"
        >
          <Radio size={15} className="text-fuchsia-300" />
          Connect your YouTube channels and Instagram accounts to pull in your real published posts automatically.
        </button>
      )}

      {/* Live synced posts */}
      {live && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-white">
              <Radio size={16} className="text-emerald-400" /> Synced posts
              <span className="chip border-white/10 text-white/50">{liveFeed.length}</span>
            </h2>
            <button className="btn-ghost !py-1.5 !text-xs" onClick={syncAll}>
              <RefreshCw size={13} /> Refresh
            </button>
          </div>
          {liveFeed.length === 0 ? (
            <div className="card text-sm text-white/40">
              No synced posts for this account yet. Open{" "}
              <button className="text-violet-300 hover:text-violet-200" onClick={() => setPage("integrations")}>
                Integrations
              </button>{" "}
              and sync to pull them in.
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {liveFeed.map((p, idx) => (
                <LivePostCard key={p.id} post={p} idx={idx} />
              ))}
            </div>
          )}
        </section>
      )}

      {/* Manual posts */}
      <section className="space-y-3">
        {live && (
          <h2 className="font-display text-lg font-semibold text-white">
            Manually logged
            <span className="ml-2 chip border-white/10 text-white/50">{sorted.length}</span>
          </h2>
        )}
        <div className="grid gap-4 md:grid-cols-2">
          {sorted.map((p, idx) => {
            const pillar = pillarById(pillars, p.pillarId);
            const er = engagementRate(p.kpis);
            return (
              <motion.div
                key={p.id}
                layout
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.04 }}
                className="card glass-hover"
              >
                <div className="mb-3 flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-display text-base font-semibold text-white">{p.title}</h3>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <PillarBadge pillar={pillar} />
                      <span className="chip border-white/10 text-white/50">
                        {platformIcon(platforms, p.platform)} {platformName(platforms, p.platform)} · {formatName(platforms, p.platform, p.format)}
                      </span>
                      <span className="text-[11px] text-white/40">{p.publishedAt}</span>
                    </div>
                  </div>
                  <button
                    className="text-white/30 transition hover:text-rose-400"
                    aria-label={`Delete post ${p.title}`}
                    onClick={() => {
                      if (confirm(`Delete post "${p.title}"?`)) removePost(p.id);
                    }}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>

                <div className="mb-3 grid grid-cols-3 gap-2 text-center">
                  <Metric icon={<Eye size={14} />} value={fmt(p.kpis.views)} label="views" />
                  <Metric icon={<Heart size={14} />} value={fmt(p.kpis.likes)} label="likes" />
                  <Metric icon={<Bookmark size={14} />} value={fmt(p.kpis.saves)} label="saves" />
                  <Metric icon={<MessageCircle size={14} />} value={fmt(p.kpis.comments)} label="comments" />
                  <Metric icon={<Share2 size={14} />} value={fmt(p.kpis.shares)} label="shares" />
                  <Metric icon={<Eye size={14} />} value={fmt(p.kpis.reach)} label="reach" />
                </div>

                <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2">
                  <span className="text-xs text-white/50">Engagement rate</span>
                  <span
                    className="font-display text-sm font-bold"
                    style={{ color: er >= 5 ? "#34d399" : er >= 2 ? "#fbbf24" : "#f87171" }}
                  >
                    {er.toFixed(1)}%
                  </span>
                </div>
              </motion.div>
            );
          })}
          {sorted.length === 0 && (
            <div className="text-sm text-white/40">No manually logged posts yet.</div>
          )}
        </div>
      </section>

      <Modal
        open={open}
        title="Log a Published Post"
        onClose={() => setOpen(false)}
        footer={
          <>
            <button className="btn-ghost" onClick={() => setOpen(false)}>Cancel</button>
            <button className="btn-primary" onClick={submit}>Save Post</button>
          </>
        }
      >
        <div>
          <label className="label">Title</label>
          <input className="input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} autoFocus />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Pillar</label>
            <select className="input" value={form.pillarId} onChange={(e) => setForm({ ...form, pillarId: e.target.value })}>
              {pillars.map((p) => <option key={p.id} value={p.id}>{p.icon} {p.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Platform</label>
            <select
              className="input"
              value={form.platform}
              onChange={(e) =>
                setForm({
                  ...form,
                  platform: e.target.value,
                  format: firstFormatId(platforms, e.target.value),
                })
              }
            >
              {platforms.map((p) => (
                <option key={p.id} value={p.id}>{p.icon} {p.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Format</label>
            <select className="input" value={form.format} onChange={(e) => setForm({ ...form, format: e.target.value })}>
              {(platforms.find((p) => p.id === form.platform)?.formats ?? []).map((f) => (
                <option key={f.id} value={f.id}>{f.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Published</label>
            <input type="date" className="input" value={form.publishedAt} onChange={(e) => setForm({ ...form, publishedAt: e.target.value })} />
          </div>
        </div>
        <div>
          <label className="label">URL</label>
          <input className="input" value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} placeholder="https://" />
        </div>
        <div className="grid grid-cols-3 gap-3">
          {(["views", "likes", "comments", "shares", "saves", "reach"] as const).map((k) => (
            <div key={k}>
              <label className="label">{k}</label>
              <input
                type="number"
                className="input"
                value={form[k]}
                onChange={(e) => setForm({ ...form, [k]: e.target.value })}
                placeholder="0"
              />
            </div>
          ))}
        </div>
      </Modal>
    </div>
  );
}

function LivePostCard({ post, idx }: { post: LivePost; idx: number }) {
  const isYt = post.platform === "youtube";
  const er = post.reach > 0 ? ((post.likes + post.comments + post.saves) / post.reach) * 100 : 0;
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: idx * 0.03 }}
      className="card glass-hover"
    >
      <div className="mb-3 flex items-start gap-3">
        {post.thumb ? (
          <img src={post.thumb} alt="" className="h-14 w-20 shrink-0 rounded-lg object-cover" />
        ) : (
          <span
            className="grid h-14 w-20 shrink-0 place-items-center rounded-lg"
            style={{ background: isYt ? "#ff3b3022" : "#e1306c22" }}
          >
            {isYt ? <Youtube size={20} className="text-[#ff3b30]" /> : <Instagram size={20} className="text-[#e1306c]" />}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <h3 className="line-clamp-2 text-sm font-semibold text-white">{post.title}</h3>
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            <span className="chip border-white/10 text-white/50">
              {isYt ? <Youtube size={12} className="text-[#ff3b30]" /> : <Instagram size={12} className="text-[#e1306c]" />}
              {post.accountName}
            </span>
            {post.publishedAt && <span className="text-[11px] text-white/40">{post.publishedAt}</span>}
          </div>
        </div>
        {post.url && (
          <a
            href={post.url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-white/30 transition hover:text-white"
            title="Open post"
          >
            <ExternalLink size={16} />
          </a>
        )}
      </div>

      <div className="grid grid-cols-3 gap-2 text-center">
        {isYt ? (
          <>
            <Metric icon={<Eye size={14} />} value={fmt(post.views)} label="views" />
            <Metric icon={<Heart size={14} />} value={fmt(post.likes)} label="likes" />
            <Metric icon={<MessageCircle size={14} />} value={fmt(post.comments)} label="comments" />
          </>
        ) : (
          <>
            <Metric icon={<Eye size={14} />} value={fmt(post.reach)} label="reach" />
            <Metric icon={<Heart size={14} />} value={fmt(post.likes)} label="likes" />
            <Metric icon={<Bookmark size={14} />} value={fmt(post.saves)} label="saves" />
          </>
        )}
      </div>

      {!isYt && post.reach > 0 && (
        <div className="mt-3 flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2">
          <span className="text-xs text-white/50">Engagement rate</span>
          <span
            className="font-display text-sm font-bold"
            style={{ color: er >= 5 ? "#34d399" : er >= 2 ? "#fbbf24" : "#f87171" }}
          >
            {er.toFixed(1)}%
          </span>
        </div>
      )}
    </motion.div>
  );
}

function Metric({ icon, value, label }: { icon: JSX.Element; value: string; label: string }) {
  return (
    <div className="rounded-lg border border-white/10 bg-white/[0.03] py-2">
      <div className="flex items-center justify-center gap-1 text-white/40">{icon}</div>
      <div className="mt-0.5 font-display text-sm font-bold text-white">{value}</div>
      <div className="text-[10px] text-white/40">{label}</div>
    </div>
  );
}
