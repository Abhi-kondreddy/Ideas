import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  Plus,
  Trash2,
  Heart,
  MessageCircle,
  Share2,
  Bookmark,
  Eye,
  Clapperboard,
  ExternalLink,
} from "lucide-react";
import Modal from "../components/Modal";
import { useStore } from "../store/useStore";
import {
  engagementRate,
  fmt,
  platformIcon,
  platformName,
  formatName,
  firstFormatId,
} from "../lib";
import type { ProductionPost } from "../types";

type SortKey = "recent" | "views" | "likes" | "engagement";

export default function ProductionPosts() {
  const productions = useStore((s) => s.productions);
  const platforms = useStore((s) => s.platforms);
  const posts = useStore((s) => s.productionPosts);
  const addProdPost = useStore((s) => s.addProdPost);
  const removeProdPost = useStore((s) => s.removeProdPost);

  const projects = productions.filter((p) => !p.isConcept);
  const [projectFilter, setProjectFilter] = useState("");
  const [sortBy, setSortBy] = useState<SortKey>("recent");
  const [open, setOpen] = useState(false);

  const projName = (id?: string) => productions.find((p) => p.id === id)?.title;

  const sorted = useMemo(() => {
    const metric = (p: ProductionPost) => {
      if (sortBy === "views") return p.kpis.views || p.kpis.reach;
      if (sortBy === "likes") return p.kpis.likes;
      if (sortBy === "engagement")
        return p.kpis.likes + p.kpis.comments + p.kpis.saves + p.kpis.shares;
      return 0;
    };
    return posts
      .filter((p) => !projectFilter || p.productionId === projectFilter)
      .sort((a, b) =>
        sortBy === "recent"
          ? b.publishedAt.localeCompare(a.publishedAt)
          : metric(b) - metric(a)
      );
  }, [posts, projectFilter, sortBy]);

  const [form, setForm] = useState({
    title: "",
    productionId: "",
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
    addProdPost({
      title: form.title.trim(),
      productionId: form.productionId || undefined,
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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-white md:text-3xl">
            Production Posts
          </h1>
          <p className="mt-1 text-sm text-white/50">
            Published output from your productions — separate from Creator posts,
            filtered by project.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            className="input w-auto"
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            title="Filter by project"
          >
            <option value="">All projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.emoji || "🎬"} {p.title}
              </option>
            ))}
          </select>
          <select
            className="input w-auto"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortKey)}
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

      <div className="grid gap-4 md:grid-cols-2">
        {sorted.map((p, idx) => {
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
                    {projName(p.productionId) && (
                      <span className="chip border-violet-400/30 bg-violet-400/10 text-[11px] text-violet-200">
                        <Clapperboard size={11} /> {projName(p.productionId)}
                      </span>
                    )}
                    <span className="chip border-white/10 text-white/50">
                      {platformIcon(platforms, p.platform)} {platformName(platforms, p.platform)} ·{" "}
                      {formatName(platforms, p.platform, p.format)}
                    </span>
                    <span className="text-[11px] text-white/40">{p.publishedAt}</span>
                  </div>
                </div>
                <div className="flex shrink-0 gap-2">
                  {p.url && (
                    <a href={p.url} target="_blank" rel="noreferrer" className="text-white/30 hover:text-white" title="Open">
                      <ExternalLink size={16} />
                    </a>
                  )}
                  <button
                    className="text-white/30 transition hover:text-rose-400"
                    onClick={() => {
                      if (confirm(`Delete post "${p.title}"?`)) removeProdPost(p.id);
                    }}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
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
          <div className="card text-sm text-white/40">
            No production posts logged yet. Log what you've published for a project.
          </div>
        )}
      </div>

      <Modal
        open={open}
        title="Log a Production Post"
        onClose={() => setOpen(false)}
        footer={
          <>
            <button className="btn-ghost" onClick={() => setOpen(false)}>
              Cancel
            </button>
            <button className="btn-primary" onClick={submit}>
              Save Post
            </button>
          </>
        }
      >
        <div>
          <label className="label">Title</label>
          <input
            className="input"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            autoFocus
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Project</label>
            <select
              className="input"
              value={form.productionId}
              onChange={(e) => setForm({ ...form, productionId: e.target.value })}
            >
              <option value="">— No project —</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.emoji || "🎬"} {p.title}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Platform</label>
            <select
              className="input"
              value={form.platform}
              onChange={(e) =>
                setForm({ ...form, platform: e.target.value, format: firstFormatId(platforms, e.target.value) })
              }
            >
              {platforms.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.icon} {p.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Format</label>
            <select className="input" value={form.format} onChange={(e) => setForm({ ...form, format: e.target.value })}>
              {(platforms.find((p) => p.id === form.platform)?.formats ?? []).map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Published</label>
            <input
              type="date"
              className="input"
              value={form.publishedAt}
              onChange={(e) => setForm({ ...form, publishedAt: e.target.value })}
            />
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

function Metric({ icon, value, label }: { icon: JSX.Element; value: string; label: string }) {
  return (
    <div className="rounded-lg border border-white/10 bg-white/[0.03] py-2">
      <div className="flex items-center justify-center gap-1 text-white/40">{icon}</div>
      <div className="mt-0.5 font-display text-sm font-bold text-white">{value}</div>
      <div className="text-[10px] text-white/40">{label}</div>
    </div>
  );
}
