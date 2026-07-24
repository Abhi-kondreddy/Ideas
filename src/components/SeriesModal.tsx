import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  ArrowLeft,
  Film,
  Clapperboard,
  TrendingUp,
  Eye,
  CheckCircle2,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  SlidersHorizontal,
  ChevronDown,
} from "lucide-react";
import { useStore } from "../store/useStore";
import {
  studioCompleteness,
  engagementRate,
  fmt,
  pillarById,
  platformName,
  formatName,
} from "../lib";
import type { ContentItem, ContentStatus, Post } from "../types";

const STAGES: { id: ContentStatus; label: string; color: string }[] = [
  { id: "idea", label: "Idea", color: "#a855f7" },
  { id: "scripting", label: "Scripting", color: "#6366f1" },
  { id: "filming", label: "Filming", color: "#f43f5e" },
  { id: "editing", label: "Editing", color: "#fb923c" },
  { id: "scheduled", label: "Scheduled", color: "#22d3ee" },
  { id: "posted", label: "Posted", color: "#34d399" },
];
const stageColor = (s: ContentStatus) => STAGES.find((x) => x.id === s)?.color || "#94a3b8";
const stageLabel = (s: ContentStatus) => STAGES.find((x) => x.id === s)?.label || s;

// Deterministic gradient per series name so each has a stable identity.
const PALETTES: [string, string][] = [
  ["#a855f7", "#22d3ee"],
  ["#f43f5e", "#fb923c"],
  ["#6366f1", "#a855f7"],
  ["#34d399", "#22d3ee"],
  ["#fb7185", "#f59e0b"],
  ["#38bdf8", "#818cf8"],
  ["#f472b6", "#a855f7"],
  ["#2dd4bf", "#3b82f6"],
];
const hashIndex = (s: string, n: number) => {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h % n;
};

interface SeriesInfo {
  name: string;
  videos: ContentItem[];
  gradient: [string, string];
  emoji: string;
  total: number;
  posted: number;
  inProgress: number;
  avgCompleteness: number;
  stageCounts: Record<ContentStatus, number>;
  totalViews: number;
  nextDate?: string;
}

function Ring({ pct, color, size = 46 }: { pct: number; color: string; size?: number }) {
  const stroke = 5;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const off = c - (Math.min(100, Math.max(0, pct)) / 100) * c;
  return (
    <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
      <circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(255,255,255,0.12)" strokeWidth={stroke} fill="none" />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        stroke={color}
        strokeWidth={stroke}
        fill="none"
        strokeDasharray={c}
        strokeDashoffset={off}
        strokeLinecap="round"
      />
    </svg>
  );
}

function StageBar({ counts, total }: { counts: Record<ContentStatus, number>; total: number }) {
  return (
    <div className="flex h-2 w-full overflow-hidden rounded-full bg-white/10">
      {STAGES.map((s) =>
        counts[s.id] > 0 ? (
          <div
            key={s.id}
            style={{ width: `${(counts[s.id] / total) * 100}%`, background: s.color }}
            title={`${counts[s.id]} ${s.label}`}
          />
        ) : null
      )}
    </div>
  );
}

export default function SeriesModal({
  open,
  hidden = false,
  onClose,
  onOpenVideo,
}: {
  open: boolean;
  hidden?: boolean; // kept mounted but visually hidden (e.g. a detail modal is on top)
  onClose: () => void;
  onOpenVideo: (id: string) => void;
}) {
  const content = useStore((s) => s.content);
  const posts = useStore((s) => s.posts);
  const pillars = useStore((s) => s.pillars);
  const platforms = useStore((s) => s.platforms);
  const seriesNames = useStore((s) => s.seriesNames);
  const addSeries = useStore((s) => s.addSeries);
  const removeSeries = useStore((s) => s.removeSeries);
  const renameSeries = useStore((s) => s.renameSeries);
  const [selected, setSelected] = useState<string | null>(null);
  const [newName, setNewName] = useState("");
  const [renaming, setRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState("");

  useEffect(() => {
    if (!open) setSelected(null);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (hidden) return; // a detail modal is on top; let it handle Escape
      if (e.key === "Escape") {
        if (selected) setSelected(null);
        else onClose();
      }
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, selected, onClose, hidden]);

  // Match a posted video to a logged post by title to surface real stats.
  const postByTitle = useMemo(() => {
    const map = new Map<string, Post>();
    for (const p of posts) map.set(p.title.trim().toLowerCase(), p);
    return map;
  }, [posts]);

  const seriesList = useMemo<SeriesInfo[]>(() => {
    const groups = new Map<string, ContentItem[]>();
    for (const c of content) {
      const name = (c.series || "").trim();
      if (!name) continue;
      const arr = groups.get(name) || [];
      arr.push(c);
      groups.set(name, arr);
    }
    // Include user-created series that don't have any videos yet.
    const allNames = Array.from(new Set([...groups.keys(), ...seriesNames]));
    const infos: SeriesInfo[] = [];
    allNames.forEach((name) => {
      const videos = groups.get(name) || [];
      const stageCounts = STAGES.reduce(
        (acc, s) => ({ ...acc, [s.id]: videos.filter((v) => v.status === s.id).length }),
        {} as Record<ContentStatus, number>
      );
      const posted = stageCounts.posted;
      const avgCompleteness = videos.length
        ? Math.round(videos.reduce((s, v) => s + studioCompleteness(v).score, 0) / videos.length)
        : 0;
      // Dominant pillar → its emoji for a bit of personality.
      const pillarFreq = new Map<string, number>();
      videos.forEach((v) => pillarFreq.set(v.pillarId, (pillarFreq.get(v.pillarId) || 0) + 1));
      const domPillarId = [...pillarFreq.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
      const emoji = pillarById(pillars, domPillarId)?.icon || "🎬";
      let totalViews = 0;
      videos.forEach((v) => {
        if (v.status === "posted") {
          const p = postByTitle.get(v.title.trim().toLowerCase());
          if (p) totalViews += p.kpis.views;
        }
      });
      const upcoming = videos
        .filter((v) => v.status !== "posted" && v.targetDate)
        .map((v) => v.targetDate as string)
        .sort();
      infos.push({
        name,
        videos,
        gradient: PALETTES[hashIndex(name, PALETTES.length)],
        emoji,
        total: videos.length,
        posted,
        inProgress: videos.length - posted,
        avgCompleteness,
        stageCounts,
        totalViews,
        nextDate: upcoming[0],
      });
    });
    return infos.sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
  }, [content, pillars, postByTitle, seriesNames]);

  const activeSeries = selected ? seriesList.find((s) => s.name === selected) : null;

  if (!open) return null;

  return createPortal(
    <AnimatePresence>
      <motion.div
        className="fixed inset-0 z-[70] overflow-y-auto bg-ink-950/80 backdrop-blur-md"
        style={{ display: hidden ? "none" : undefined }}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
      >
        <div className="mx-auto min-h-full w-full max-w-6xl px-5 py-8">
          {/* Header */}
          <div className="mb-6 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              {activeSeries ? (
                <button className="btn-ghost !px-2.5" onClick={() => setSelected(null)}>
                  <ArrowLeft size={18} />
                </button>
              ) : (
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-fuchsia-500 to-cyan-400 text-white">
                  <Clapperboard size={20} />
                </span>
              )}
              <div>
                {activeSeries && renaming ? (
                  <input
                    autoFocus
                    className="input !py-1 font-display text-xl font-bold"
                    value={renameValue}
                    onChange={(e) => setRenameValue(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && renameValue.trim()) {
                        const to = renameValue.trim();
                        renameSeries(activeSeries.name, to);
                        setSelected(to);
                        setRenaming(false);
                      }
                      if (e.key === "Escape") setRenaming(false);
                    }}
                    onBlur={() => {
                      if (renameValue.trim() && renameValue.trim() !== activeSeries.name) {
                        renameSeries(activeSeries.name, renameValue.trim());
                        setSelected(renameValue.trim());
                      }
                      setRenaming(false);
                    }}
                  />
                ) : (
                  <h2
                    className={`font-display text-2xl font-bold text-white ${activeSeries ? "cursor-text hover:text-white/80" : ""}`}
                    onClick={() => {
                      if (activeSeries) {
                        setRenameValue(activeSeries.name);
                        setRenaming(true);
                      }
                    }}
                    title={activeSeries ? "Click to rename" : undefined}
                  >
                    {activeSeries ? activeSeries.name : "Series"}
                  </h2>
                )}
                <p className="text-sm text-white/50">
                  {activeSeries
                    ? `${activeSeries.total} video${activeSeries.total === 1 ? "" : "s"} · ${activeSeries.posted} posted`
                    : `${seriesList.length} series across your pipeline`}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {activeSeries && (
                <button
                  className="btn-ghost border-rose-500/30 text-rose-300 hover:bg-rose-500/10 !py-1.5 !text-xs"
                  onClick={() => {
                    const n = activeSeries.name;
                    if (
                      confirm(
                        `Delete the "${n}" series? Its ${activeSeries.total} video${
                          activeSeries.total === 1 ? "" : "s"
                        } will be kept but no longer grouped.`
                      )
                    ) {
                      removeSeries(n);
                      setSelected(null);
                    }
                  }}
                >
                  <Trash2 size={14} /> Delete series
                </button>
              )}
              <button className="rounded-lg p-2 text-white/50 transition hover:bg-white/10 hover:text-white" onClick={onClose} aria-label="Close">
                <X size={20} />
              </button>
            </div>
          </div>

          {/* Overview grid */}
          {!activeSeries && (
            <>
              <div className="mb-5 flex flex-wrap gap-2">
                <input
                  className="input min-w-[220px] flex-1"
                  value={newName}
                  placeholder="Create a series — e.g. Office, Diet, Travel Diaries"
                  onChange={(e) => setNewName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && newName.trim()) {
                      const n = newName.trim();
                      addSeries(n);
                      setNewName("");
                      setSelected(n);
                    }
                  }}
                />
                <button
                  className="btn-primary"
                  onClick={() => {
                    const n = newName.trim();
                    if (!n) return;
                    addSeries(n);
                    setNewName("");
                    setSelected(n);
                  }}
                >
                  <Plus size={16} /> Create series
                </button>
              </div>

              {seriesList.length === 0 ? (
                <div className="grid place-items-center rounded-2xl border border-dashed border-white/15 py-20 text-center">
                  <Film size={40} className="mb-3 text-white/25" />
                  <div className="font-display text-lg font-semibold text-white">No series yet</div>
                  <p className="mt-1 max-w-sm text-sm text-white/45">
                    Give any content item a <span className="text-white/70">Series</span> name (in its
                    details) — e.g. "Office", "Diet", "Travel Diaries" — and it'll show up here as a
                    collection.
                  </p>
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {seriesList.map((s, i) => (
                    <motion.button
                      key={s.name}
                      initial={{ opacity: 0, y: 16 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.04 }}
                      onClick={() => setSelected(s.name)}
                      className="group overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03] text-left transition hover:-translate-y-0.5 hover:border-white/25"
                    >
                      {/* Accent band */}
                      <div
                        className="relative h-24 p-4"
                        style={{ background: `linear-gradient(135deg, ${s.gradient[0]}, ${s.gradient[1]})` }}
                      >
                        <div className="absolute right-3 top-3 text-3xl opacity-90">{s.emoji}</div>
                        <div className="absolute bottom-3 left-4">
                          <div className="font-display text-lg font-bold text-white drop-shadow">{s.name}</div>
                          <div className="text-xs font-medium text-white/85">
                            {s.total} video{s.total === 1 ? "" : "s"}
                          </div>
                        </div>
                      </div>
                      {/* Body */}
                      <div className="space-y-3 p-4">
                        <StageBar counts={s.stageCounts} total={s.total} />
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <div className="relative grid place-items-center">
                              <Ring pct={s.avgCompleteness} color={s.gradient[0]} />
                              <span className="absolute text-[11px] font-bold text-white">
                                {s.avgCompleteness}%
                              </span>
                            </div>
                            <div className="text-xs text-white/55">
                              <div className="flex items-center gap-1 text-emerald-300">
                                <CheckCircle2 size={13} /> {s.posted} posted
                              </div>
                              <div className="mt-0.5">{s.inProgress} in progress</div>
                            </div>
                          </div>
                          <div className="text-right text-xs text-white/50">
                            {s.totalViews > 0 && (
                              <div className="flex items-center justify-end gap-1 text-white/70">
                                <Eye size={13} /> {fmt(s.totalViews)}
                              </div>
                            )}
                            {s.nextDate && <div className="mt-0.5">Next {s.nextDate}</div>}
                          </div>
                        </div>
                      </div>
                    </motion.button>
                  ))}
                </div>
              )}

              {seriesList.length > 0 && (
                <div className="mt-6 flex flex-wrap items-center gap-3 text-[11px] text-white/40">
                  <span>Stages:</span>
                  {STAGES.map((s) => (
                    <span key={s.id} className="inline-flex items-center gap-1">
                      <span className="h-2 w-2 rounded-full" style={{ background: s.color }} />
                      {s.label}
                    </span>
                  ))}
                </div>
              )}
            </>
          )}

          {/* Series detail */}
          {activeSeries && (
            <SeriesDetail
              key={activeSeries.name}
              info={activeSeries}
              pillars={pillars}
              platforms={platforms}
              postByTitle={postByTitle}
              onOpenVideo={onOpenVideo}
            />
          )}
        </div>
      </motion.div>
    </AnimatePresence>,
    document.body
  );
}

function SeriesDetail({
  info,
  pillars,
  platforms,
  postByTitle,
  onOpenVideo,
}: {
  info: SeriesInfo;
  pillars: { id: string; name: string; icon: string; color: string }[];
  platforms: { id: string; name: string; formats: { id: string; name: string }[] }[];
  postByTitle: Map<string, Post>;
  onOpenVideo: (id: string) => void;
}) {
  const updateContent = useStore((s) => s.updateContent);
  const moveSeriesEpisode = useStore((s) => s.moveSeriesEpisode);
  const setSeriesTemplate = useStore((s) => s.setSeriesTemplate);
  const seriesTemplates = useStore((s) => s.seriesTemplates);
  const seriesNames = useStore((s) => s.seriesNames);
  const content = useStore((s) => s.content);

  const ordered = [...info.videos].sort(
    (a, b) =>
      (a.seriesOrder ?? Number.MAX_SAFE_INTEGER) - (b.seriesOrder ?? Number.MAX_SAFE_INTEGER) ||
      (a.targetDate || a.createdAt).localeCompare(b.targetDate || b.createdAt)
  );

  // Analytics: views per posted episode (matched to a logged post).
  const viewsSeries = ordered
    .map((v) => ({
      title: v.title,
      views: postByTitle.get(v.title.trim().toLowerCase())?.kpis.views || 0,
    }))
    .filter((x) => x.views > 0);
  const maxViews = Math.max(1, ...viewsSeries.map((x) => x.views));
  const avgViews = viewsSeries.length
    ? Math.round(viewsSeries.reduce((s, x) => s + x.views, 0) / viewsSeries.length)
    : 0;

  // Other series to move a video into.
  const otherSeries = Array.from(
    new Set([...seriesNames, ...content.map((c) => (c.series || "").trim()).filter(Boolean)])
  )
    .filter((n) => n !== info.name)
    .sort((a, b) => a.localeCompare(b));

  return (
    <div className="space-y-5">
      {/* Summary strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <SummaryStat label="Videos" value={String(info.total)} />
        <SummaryStat label="Posted" value={String(info.posted)} tone="#34d399" />
        <SummaryStat label="Avg views" value={avgViews > 0 ? fmt(avgViews) : "—"} tone="#a855f7" />
        <SummaryStat label="Avg completeness" value={`${info.avgCompleteness}%`} tone={info.gradient[0]} />
        <SummaryStat label="Total views" value={info.totalViews > 0 ? fmt(info.totalViews) : "—"} tone="#22d3ee" />
      </div>

      {/* Episode views trend */}
      {viewsSeries.length >= 2 && (
        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
          <div className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-white/40">
            Views by episode
          </div>
          <div className="flex items-end gap-2" style={{ height: 96 }}>
            {viewsSeries.map((x, i) => (
              <div key={i} className="flex flex-1 flex-col items-center justify-end gap-1" title={`${x.title}: ${fmt(x.views)} views`}>
                <span className="text-[10px] text-white/55">{fmt(x.views)}</span>
                <div
                  className="w-full rounded-t"
                  style={{
                    height: `${Math.max(4, (x.views / maxViews) * 72)}px`,
                    background: `linear-gradient(to top, ${info.gradient[0]}, ${info.gradient[1]})`,
                  }}
                />
                <span className="w-full truncate text-center text-[9px] text-white/35">{x.title}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Template editor */}
      <SeriesTemplateEditor
        name={info.name}
        template={seriesTemplates[info.name]}
        pillars={pillars}
        platforms={platforms}
        onSave={(t) => setSeriesTemplate(info.name, t)}
      />

      {/* Videos */}
      {ordered.length === 0 && (
        <div className="rounded-xl border border-dashed border-white/15 p-8 text-center text-sm text-white/45">
          No videos in this series yet. Create content and pick{" "}
          <span className="text-white/70">"{info.name}"</span> as its series (in New Content or a
          video's details).
        </div>
      )}
      <div className="space-y-2">
        {ordered.map((v, i) => {
          const studio = studioCompleteness(v);
          const post = v.status === "posted" ? postByTitle.get(v.title.trim().toLowerCase()) : undefined;
          const pillar = pillarById(pillars as never, v.pillarId);
          return (
            <div
              key={v.id}
              className="flex flex-col gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3 sm:flex-row sm:items-center"
            >
              {/* Reorder */}
              <div className="flex shrink-0 flex-row gap-1 sm:flex-col">
                <button
                  className="rounded p-0.5 text-white/40 hover:text-white disabled:opacity-25"
                  disabled={i === 0}
                  onClick={() => moveSeriesEpisode(info.name, v.id, -1)}
                  title="Move up"
                >
                  <ArrowUp size={14} />
                </button>
                <button
                  className="rounded p-0.5 text-white/40 hover:text-white disabled:opacity-25"
                  disabled={i === ordered.length - 1}
                  onClick={() => moveSeriesEpisode(info.name, v.id, 1)}
                  title="Move down"
                >
                  <ArrowDown size={14} />
                </button>
              </div>

              {/* Title (opens details) */}
              <button
                onClick={() => onOpenVideo(v.id)}
                className="flex min-w-0 flex-1 items-center gap-3 text-left"
              >
                <span
                  className="shrink-0 rounded-md px-2 py-0.5 text-[11px] font-bold text-ink-950"
                  style={{ background: stageColor(v.status) }}
                >
                  {stageLabel(v.status)}
                </span>
                <div className="min-w-0">
                  <div className="truncate font-medium text-white">{v.title}</div>
                  <div className="truncate text-xs text-white/45">
                    {pillar ? `${pillar.icon} ${pillar.name} · ` : ""}
                    {platformName(platforms as never, v.platform)} ·{" "}
                    {formatName(platforms as never, v.platform, v.format)}
                    {v.targetDate ? ` · 📅 ${v.targetDate}` : ""}
                  </div>
                </div>
              </button>

              {/* Stats / completeness */}
              <div className="flex items-center gap-3 sm:w-auto">
                {post ? (
                  <div className="flex items-center gap-3 text-xs">
                    <span className="flex items-center gap-1 text-white/70">
                      <Eye size={13} /> {fmt(post.kpis.views)}
                    </span>
                    <span className="flex items-center gap-1 text-emerald-300">
                      <TrendingUp size={13} /> {engagementRate(post.kpis).toFixed(1)}%
                    </span>
                  </div>
                ) : (
                  <div className="w-24">
                    <div className="mb-1 flex justify-between text-[10px] text-white/40">
                      <span>Studio</span>
                      <span>{studio.score}%</span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-fuchsia-500 to-cyan-400"
                        style={{ width: `${studio.score}%` }}
                      />
                    </div>
                  </div>
                )}

                {/* Move to another series */}
                <select
                  className="input !w-auto !py-1 !text-xs"
                  value={info.name}
                  title="Move to another series"
                  onChange={(e) => {
                    const val = e.target.value;
                    updateContent(v.id, { series: val === "__none" ? undefined : val });
                  }}
                >
                  <option value={info.name}>{info.name}</option>
                  {otherSeries.map((n) => (
                    <option key={n} value={n}>
                      Move → {n}
                    </option>
                  ))}
                  <option value="__none">Remove from series</option>
                </select>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function SeriesTemplateEditor({
  name,
  template,
  pillars,
  platforms,
  onSave,
}: {
  name: string;
  template?: import("../types").SeriesTemplate;
  pillars: { id: string; name: string; icon: string; color: string }[];
  platforms: { id: string; name: string; formats: { id: string; name: string }[] }[];
  onSave: (t: import("../types").SeriesTemplate) => void;
}) {
  const [open, setOpen] = useState(false);
  const [pillarId, setPillarId] = useState(template?.pillarId || "");
  const [platform, setPlatform] = useState(template?.platform || "");
  const [format, setFormat] = useState(template?.format || "");
  const [shotTypes, setShotTypes] = useState((template?.shotTypes || []).join("\n"));
  const [talkingPoints, setTalkingPoints] = useState((template?.talkingPoints || []).join("\n"));
  const [saved, setSaved] = useState(false);

  const platformObj = platforms.find((p) => p.id === platform);

  const save = () => {
    onSave({
      pillarId: pillarId || undefined,
      platform: platform || undefined,
      format: format || undefined,
      shotTypes: shotTypes.split("\n").map((s) => s.trim()).filter(Boolean),
      talkingPoints: talkingPoints.split("\n").map((s) => s.trim()).filter(Boolean),
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 1800);
  };

  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.03]">
      <button
        className="flex w-full items-center justify-between p-3 text-left"
        onClick={() => setOpen((o) => !o)}
      >
        <span className="flex items-center gap-2 text-sm font-semibold text-white">
          <SlidersHorizontal size={15} className="text-fuchsia-300" /> Series template
          <span className="text-xs font-normal text-white/40">
            — auto-applied to each new "{name}" episode
          </span>
        </span>
        <ChevronDown size={16} className={`text-white/40 transition ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="space-y-3 border-t border-white/10 p-3">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <div>
              <label className="label">Default pillar</label>
              <select className="input" value={pillarId} onChange={(e) => setPillarId(e.target.value)}>
                <option value="">—</option>
                {pillars.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.icon} {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Default platform</label>
              <select
                className="input"
                value={platform}
                onChange={(e) => {
                  setPlatform(e.target.value);
                  setFormat("");
                }}
              >
                <option value="">—</option>
                {platforms.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Default format</label>
              <select className="input" value={format} onChange={(e) => setFormat(e.target.value)}>
                <option value="">—</option>
                {(platformObj?.formats || []).map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div>
              <label className="label">Default shots (one per line)</label>
              <textarea
                className="input min-h-[90px]"
                value={shotTypes}
                onChange={(e) => setShotTypes(e.target.value)}
                placeholder={"Intro to camera\nB-roll\nTalking head"}
              />
            </div>
            <div>
              <label className="label">Default talking points (one per line)</label>
              <textarea
                className="input min-h-[90px]"
                value={talkingPoints}
                onChange={(e) => setTalkingPoints(e.target.value)}
                placeholder={"Hook / promise\nMain point\nCall to action"}
              />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button className="btn-primary !py-1.5 !text-xs" onClick={save}>
              Save template
            </button>
            {saved && <span className="text-xs text-emerald-300">Saved ✓</span>}
          </div>
        </div>
      )}
    </div>
  );
}

function SummaryStat({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
      <div className="text-[11px] uppercase tracking-wider text-white/40">{label}</div>
      <div className="mt-1 font-display text-xl font-bold" style={{ color: tone || "#fff" }}>
        {value}
      </div>
    </div>
  );
}
