import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Trash2,
  Check,
  Loader2,
  MapPin,
  ChevronsUp,
  Equal,
  ChevronDown,
  Wand2,
  Printer,
  Plus,
  ArrowUp,
  ArrowDown,
  Copy,
} from "lucide-react";
import Modal from "./Modal";
import LocationSearch from "./LocationSearch";
import DestinationIntel from "./DestinationIntel";
import AIAssistModal from "./AIAssistModal";
import ShootSheetPrint from "./ShootSheetPrint";
import SeriesSelect from "./SeriesSelect";
import { printDocument } from "../print";
import { buildScriptDraft } from "../services/brief";
import { useStore } from "../store/useStore";
import {
  firstFormatId,
  platformName,
  formatName,
  studioCompleteness,
  productionReadiness,
  estimatedRuntimeSec,
  formatRuntime,
  engagementRate,
} from "../lib";
import { buildDestinationSnapshot, type PlaceResult } from "../services/geo";
import type { ContentItem, ContentStatus, ContentPriority, ProductionPlan } from "../types";
const uid = () => Math.random().toString(36).slice(2, 10);

const PRIORITIES: ContentPriority[] = ["high", "medium", "low"];
const priorityMeta: Record<
  ContentPriority,
  { label: string; color: string; Icon: typeof ChevronsUp }
> = {
  high: { label: "High", color: "#f43f5e", Icon: ChevronsUp },
  medium: { label: "Medium", color: "#fbbf24", Icon: Equal },
  low: { label: "Low", color: "#38bdf8", Icon: ChevronDown },
};

const statuses: { id: ContentStatus; label: string }[] = [
  { id: "idea", label: "Idea" },
  { id: "scripting", label: "Scripting" },
  { id: "filming", label: "Filming" },
  { id: "editing", label: "Editing" },
  { id: "scheduled", label: "Scheduled" },
  { id: "posted", label: "Posted" },
];
const STAGE_IDS: ContentStatus[] = statuses.map((s) => s.id);

const phaseMeta: Record<
  ContentStatus,
  { label: string; placeholder: string; emoji: string }
> = {
  idea: {
    label: "Concept & Angle",
    placeholder: "What's the core idea? Why now? Who is it for? What's the promise?",
    emoji: "💡",
  },
  scripting: {
    label: "Script / Outline",
    placeholder: "Hook, talking points, beat-by-beat script, CTA...",
    emoji: "✍️",
  },
  filming: {
    label: "Filming Notes",
    placeholder: "Shot list, locations, gear, B-roll, wardrobe...",
    emoji: "🎥",
  },
  editing: {
    label: "Editing Notes",
    placeholder: "Cuts, pacing, music, captions, thumbnail ideas...",
    emoji: "✂️",
  },
  scheduled: {
    label: "Publish Details",
    placeholder: "Caption, hashtags, publish time, cross-posting plan...",
    emoji: "📅",
  },
  posted: {
    label: "Post-Mortem",
    placeholder: "Live link, what worked, key metrics, learnings for next time...",
    emoji: "📈",
  },
};

const TITLE_CHECKLIST = [
  "Clear outcome",
  "Audience-specific",
  "Strong hook words",
  "Platform friendly length",
];
const DEFAULT_STAGE_CHECKLIST: Record<ContentStatus, string[]> = {
  idea: ["Outcome defined", "Audience defined"],
  scripting: ["Hook written", "CTA included", "Sections outlined"],
  filming: ["Shots captured", "Audio clean", "B-roll captured"],
  editing: ["Captions added", "Pacing polished", "Music finalized"],
  scheduled: ["Caption final", "Hashtags set", "Publish slot selected"],
  posted: ["Link saved", "KPI snapshot logged", "Retrospective written"],
};

export default function ContentDetailModal({
  itemId,
  onClose,
  scope = "creator",
}: {
  itemId: string | null;
  onClose: () => void;
  scope?: "creator" | "production";
}) {
  const store = useStore();
  const { pillars, platforms, posts, trips, contentStageFields } = store;
  // Scope selects which slice + actions this modal operates on, so the exact
  // same rich editor powers both Creator content and Production Studio content.
  const isProd = scope === "production";
  const content = isProd ? store.productionContent : store.content;
  const updateContent = isProd ? store.updateProdContent : store.updateContent;
  const removeContent = isProd ? store.removeProdContent : store.removeContent;
  const duplicateContent = isProd ? store.duplicateProdContent : store.duplicateContent;
  const item = content.find((c) => c.id === itemId) || null;

  const [draft, setDraft] = useState<ContentItem | null>(item);
  const [loadingDest, setLoadingDest] = useState(false);
  const [assistOpen, setAssistOpen] = useState(false);
  const [detailTab, setDetailTab] = useState<
    "basics" | "current" | "history" | "studio" | "production"
  >("current");
  const [historyStage, setHistoryStage] = useState<ContentStatus>("idea");
  const [keywordDraft, setKeywordDraft] = useState("");
  const [hashtagDraft, setHashtagDraft] = useState("");
  const [refDraft, setRefDraft] = useState("");
  const [talkDraft, setTalkDraft] = useState("");
  const [actionDraft, setActionDraft] = useState("");
  const [gearDraft, setGearDraft] = useState("");
  const [wardrobeDraft, setWardrobeDraft] = useState("");
  const [locationDraft, setLocationDraft] = useState("");

  useEffect(() => {
    setDraft(item);
    setDetailTab("current");
  }, [itemId]); // reset when a different tile opens

  // If the underlying item changes externally (cloud pull, another tab) while
  // the modal is open, adopt it — but only when the user has no unsaved edits,
  // so we never clobber in-progress typing.
  const draftRef = useRef(draft);
  draftRef.current = draft;
  const lastItemRef = useRef<ContentItem | null>(item);
  useEffect(() => {
    const cur = content.find((c) => c.id === itemId) || null;
    const prev = lastItemRef.current;
    lastItemRef.current = cur;
    if (!cur || !prev || !draftRef.current) return;
    if (
      cur.updatedAt !== prev.updatedAt &&
      JSON.stringify(draftRef.current) === JSON.stringify(prev)
    ) {
      setDraft(cur);
    }
  }, [content, itemId]);

  const loadDestination = async (place: PlaceResult) => {
    setLoadingDest(true);
    try {
      const snap = await buildDestinationSnapshot(place);
      setDraft((d) => (d ? { ...d, destination: snap } : d));
    } finally {
      setLoadingDest(false);
    }
  };
  const refreshDestination = async () => {
    if (!draft?.destination) return;
    setLoadingDest(true);
    try {
      const l = draft.destination.location;
      const snap = await buildDestinationSnapshot({
        id: 0,
        name: l.name,
        country: l.country,
        countryCode: l.countryCode,
        admin1: l.admin1,
        lat: l.lat,
        lon: l.lon,
        timezone: l.timezone,
        population: l.population,
        elevation: l.elevation,
      });
      setDraft((d) => (d ? { ...d, destination: snap } : d));
    } finally {
      setLoadingDest(false);
    }
  };

  const set = (patch: Partial<ContentItem>) =>
    setDraft((d) => (d ? { ...d, ...patch } : d));
  const setPhaseNote = (phase: ContentStatus, value: string) =>
    setDraft((d) =>
      d ? { ...d, phaseNotes: { ...(d.phaseNotes || {}), [phase]: value } } : d
    );
  const setPhaseFieldValue = (phase: ContentStatus, field: string, value: string) =>
    setDraft((d) => {
      if (!d) return d;
      return {
        ...d,
        phaseFieldValues: {
          ...(d.phaseFieldValues || {}),
          [phase]: {
            ...(d.phaseFieldValues?.[phase] || {}),
            [field]: value,
          },
        },
      };
    });
  const setStageChecklist = (phase: ContentStatus, key: string, done: boolean) =>
    setDraft((d) =>
      d
        ? {
            ...d,
            publishingChecklist: {
              ...(d.publishingChecklist || {}),
              [phase]: { ...(d.publishingChecklist?.[phase] || {}), [key]: done },
            },
          }
        : d
    );
  const setTitleChecklist = (key: string, done: boolean) =>
    setDraft((d) =>
      d
        ? {
            ...d,
            seoPack: {
              ...(d.seoPack || {}),
              titleChecklist: { ...(d.seoPack?.titleChecklist || {}), [key]: done },
            },
          }
        : d
    );

  const setProd = (patch: Partial<ProductionPlan>) =>
    setDraft((d) => (d ? { ...d, production: { ...(d.production || {}), ...patch } } : d));

  const currentStage = draft?.status ?? "idea";

  useEffect(() => {
    setHistoryStage((prev) => (STAGE_IDS.includes(prev) ? prev : "idea"));
  }, [currentStage]);

  if (!draft) return null;

  const pillar = pillars.find((p) => p.id === draft.pillarId);
  const isTravel =
    (pillar?.id || "").toLowerCase() === "travel" ||
    (pillar?.name || "").toLowerCase().includes("travel");

  const activePlatform = platforms.find((p) => p.id === draft.platform);
  const studio = studioCompleteness(draft);
  const readiness = productionReadiness(draft);
  const runtimeSec = estimatedRuntimeSec(draft);
  const prod = draft.production || {};

  const linkedTrip = trips.find((t) => t.id === draft.tripId) || null;
  const tripDestOptions = linkedTrip
    ? Array.from(
        new Set([
          ...linkedTrip.destinations.map((d) => d.snapshot.location.name),
          ...(draft.tripDestination ? [draft.tripDestination] : []),
        ])
      )
    : [];
  const tripDayCount = (() => {
    if (!linkedTrip) return 0;
    const span =
      linkedTrip.startDate && linkedTrip.endDate
        ? Math.max(
            1,
            Math.round(
              (new Date(`${linkedTrip.endDate}T00:00:00`).getTime() -
                new Date(`${linkedTrip.startDate}T00:00:00`).getTime()) /
                86400000
            ) + 1
          )
        : 0;
    const maxItin = linkedTrip.itinerary.reduce((m, it) => Math.max(m, it.dayIndex || 0), 0);
    const base = typeof linkedTrip.days === "number" ? linkedTrip.days : span;
    return Math.max(base, maxItin, 0);
  })();

  const printShootSheet = () => printDocument("printing-shoot");

  const setExperiment = (patch: Partial<NonNullable<ContentItem["experiment"]>>) =>
    setDraft((d) =>
      d
        ? {
            ...d,
            experiment: {
              hypothesis: "",
              metric: "views",
              ...(d.experiment || {}),
              ...patch,
            },
          }
        : d
    );

  // Auto-evaluate the experiment against the matching published post, comparing
  // the chosen metric to the baseline (or the average of same platform/format posts).
  const evaluateExperiment = () => {
    const exp = draft.experiment;
    if (!exp) return;
    const post = posts.find(
      (p) => p.title.trim().toLowerCase() === draft.title.trim().toLowerCase()
    );
    if (!post) {
      setExperiment({
        result: "inconclusive",
        notes: "No matching published post found yet — log the post (same title) first.",
        evaluatedAt: new Date().toISOString(),
      });
      return;
    }
    const metricOf = (k: { views: number; reach: number } & Parameters<typeof engagementRate>[0]) =>
      exp.metric === "views" ? k.views : exp.metric === "reach" ? k.reach : engagementRate(k);
    const actual = metricOf(post.kpis);
    let benchmark = exp.baseline;
    if (benchmark == null) {
      const peers = posts.filter(
        (p) => p.id !== post.id && p.platform === post.platform && p.format === post.format
      );
      const vals = peers.map((p) => metricOf(p.kpis));
      benchmark = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : undefined;
    }
    const result: "win" | "lose" | "inconclusive" =
      benchmark != null && benchmark > 0 ? (actual >= benchmark ? "win" : "lose") : "inconclusive";
    setExperiment({
      result,
      notes:
        benchmark != null
          ? `Actual ${Math.round(actual)} vs benchmark ${Math.round(benchmark)}.`
          : "Not enough comparable posts to benchmark.",
      evaluatedAt: new Date().toISOString(),
    });
  };

  const moveInArray = <T,>(arr: T[], idx: number, dir: -1 | 1): T[] => {
    const next = [...arr];
    const j = idx + dir;
    if (j < 0 || j >= next.length) return next;
    [next[idx], next[j]] = [next[j], next[idx]];
    return next;
  };

  const save = () => {
    updateContent(draft.id, {
      title: draft.title,
      series: draft.series?.trim() || undefined,
      pillarId: draft.pillarId,
      platform: draft.platform,
      format: draft.format,
      status: draft.status,
      priority: draft.priority,
      tripId: draft.tripId,
      tripDestination: draft.tripDestination,
      tripDayIndex: draft.tripDayIndex,
      hook: draft.hook,
      targetDate: draft.targetDate,
      phaseNotes: draft.phaseNotes,
      phaseFieldValues: draft.phaseFieldValues,
      shotPlan: draft.shotPlan,
      scriptBlocks: draft.scriptBlocks,
      thumbnailLab: draft.thumbnailLab,
      seoPack: draft.seoPack,
      publishingChecklist: draft.publishingChecklist,
      assetLinks: draft.assetLinks,
      collabInfo: draft.collabInfo,
      repurposePlan: draft.repurposePlan,
      production: draft.production,
      experiment: draft.experiment,
      statusHistory:
        item && item.status !== draft.status
          ? [...(draft.statusHistory || []), { status: draft.status, at: new Date().toISOString() }]
          : draft.statusHistory,
      destination: draft.destination,
    });
    onClose();
  };

  return (
    <Modal
      open={!!itemId}
      title="Content Details"
      onClose={onClose}
      size="2xl"
      footer={
        <>
          <button
            className="btn-ghost border-rose-500/30 text-rose-300 hover:bg-rose-500/10"
            onClick={() => {
              if (confirm("Delete this content item?")) {
                removeContent(draft.id);
                onClose();
              }
            }}
          >
            <Trash2 size={15} /> Delete
          </button>
          <button
            className="btn-ghost"
            title="Duplicate this content item"
            onClick={() => {
              duplicateContent(draft.id);
              onClose();
            }}
          >
            <Copy size={15} /> Duplicate
          </button>
          <button className="btn-primary" onClick={save}>
            <Check size={15} /> Save
          </button>
        </>
      }
    >
      <div>
        <label className="label">Title</label>
        <input
          className="input"
          value={draft.title}
          onChange={(e) => set({ title: e.target.value })}
          autoFocus
        />
      </div>
      <div>
        <label className="label">Series (optional)</label>
        <SeriesSelect value={draft.series} onChange={(v) => set({ series: v })} />
        <p className="mt-1 text-[11px] text-white/40">
          Grouped in the Series view. Posting a series item spawns the next episode.
        </p>
      </div>
      <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
        <div className="mb-1 flex items-center justify-between text-xs text-white/60">
          <span>Studio completeness</span>
          <span>{studio.score}% ({studio.done}/{studio.total})</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-gradient-to-r from-fuchsia-500 to-cyan-400"
            style={{ width: `${studio.score}%` }}
          />
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between">
          <label className="label">Hook</label>
          <button
            type="button"
            className="mb-1 inline-flex items-center gap-1.5 rounded-lg border border-fuchsia-400/30 bg-fuchsia-500/10 px-2.5 py-1 text-xs font-medium text-fuchsia-200 transition hover:bg-fuchsia-500/20"
            onClick={() => setAssistOpen(true)}
          >
            <Wand2 size={13} /> AI Assist
          </button>
        </div>
        <input
          className="input"
          value={draft.hook || ""}
          onChange={(e) => set({ hook: e.target.value })}
          placeholder="The scroll-stopping first line"
        />
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <div>
          <label className="label">Pillar</label>
          <select className="input" value={draft.pillarId} onChange={(e) => set({ pillarId: e.target.value })}>
            {pillars.map((p) => (
              <option key={p.id} value={p.id}>{p.icon} {p.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Target Date</label>
          <input
            type="date"
            className="input"
            value={draft.targetDate || ""}
            onChange={(e) => set({ targetDate: e.target.value })}
          />
        </div>
        <div>
          <label className="label">Platform</label>
          <select
            className="input"
            value={draft.platform}
            onChange={(e) => set({ platform: e.target.value, format: firstFormatId(platforms, e.target.value) })}
          >
            {platforms.map((p) => (
              <option key={p.id} value={p.id}>{p.icon} {p.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Format</label>
          <select className="input" value={draft.format} onChange={(e) => set({ format: e.target.value })}>
            {(activePlatform?.formats ?? []).map((f) => (
              <option key={f.id} value={f.id}>{f.name}</option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label className="label">Stage</label>
        <div className="flex flex-wrap gap-1.5">
          {statuses.map((s) => (
            <button
              key={s.id}
              onClick={() => set({ status: s.id })}
              className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                draft.status === s.id
                  ? "border-transparent bg-gradient-to-r from-fuchsia-500 to-cyan-400 text-white"
                  : "border-white/10 bg-white/[0.03] text-white/60 hover:text-white"
              }`}
            >
              {phaseMeta[s.id].emoji} {s.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap gap-1 rounded-xl border border-white/10 bg-white/[0.03] p-1">
        {[
          { id: "current", label: "Current Stage" },
          { id: "history", label: "Stage History" },
          { id: "production", label: "Production" },
          { id: "studio", label: "Studio" },
          { id: "basics", label: "Basics" },
        ].map((t) => (
          <button
            key={t.id}
            className={`flex-1 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              detailTab === t.id
                ? "bg-gradient-to-r from-fuchsia-500/40 to-cyan-400/30 text-white"
                : "text-white/55 hover:text-white"
            }`}
            onClick={() =>
              setDetailTab(t.id as "basics" | "current" | "history" | "studio" | "production")
            }
          >
            {t.label}
          </button>
        ))}
      </div>

      <div>
        <label className="label">Priority</label>
        <div className="flex flex-wrap gap-1.5">
          {PRIORITIES.map((p) => {
            const pm = priorityMeta[p];
            const Icon = pm.Icon;
            const active = (draft.priority ?? "medium") === p;
            return (
              <button
                key={p}
                onClick={() => set({ priority: p })}
                className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition"
                style={
                  active
                    ? { borderColor: `${pm.color}66`, background: `${pm.color}22`, color: pm.color }
                    : { borderColor: "rgba(255,255,255,0.08)", color: "rgba(255,255,255,0.6)" }
                }
              >
                <Icon size={14} /> {pm.label}
              </button>
            );
          })}
        </div>
      </div>

      {trips.length > 0 && (
        <div>
          <label className="label">Trip</label>
          <select
            className="input"
            value={draft.tripId || ""}
            onChange={(e) => set({ tripId: e.target.value || undefined })}
          >
            <option value="">Not linked to a trip</option>
            {trips.map((t) => (
              <option key={t.id} value={t.id}>
                {t.emoji || "✈️"} {t.title}
              </option>
            ))}
          </select>

          {linkedTrip && (
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="label">Trip destination</label>
                <select
                  className="input"
                  value={draft.tripDestination || ""}
                  onChange={(e) => set({ tripDestination: e.target.value || undefined })}
                >
                  <option value="">Unassigned</option>
                  {tripDestOptions.map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">Trip day</label>
                <select
                  className="input"
                  value={draft.tripDayIndex ? String(draft.tripDayIndex) : ""}
                  onChange={(e) =>
                    set({ tripDayIndex: e.target.value ? Number(e.target.value) : undefined })
                  }
                >
                  <option value="">Unassigned</option>
                  {Array.from({ length: tripDayCount }, (_, i) => i + 1).map((d) => (
                    <option key={d} value={d}>
                      Day {d}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}
        </div>
      )}

      {isTravel && (
        <div className="space-y-3 border-t border-white/10 pt-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-white/40">
              <MapPin size={13} /> Destination
            </div>
            {draft.destination && (
              <button
                className="text-xs text-white/40 transition hover:text-rose-300"
                onClick={() => setDraft((d) => (d ? { ...d, destination: undefined } : d))}
              >
                Clear
              </button>
            )}
          </div>

          {!draft.destination && (
            <LocationSearch onSelect={loadDestination} placeholder="Search the destination for this content..." />
          )}

          {loadingDest && (
            <div className="flex items-center justify-center gap-2 py-6 text-white/50">
              <Loader2 className="animate-spin" size={16} /> Loading destination intel...
            </div>
          )}

          {draft.destination && !loadingDest && (
            <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
              <DestinationIntel
                snapshot={draft.destination}
                onRefresh={refreshDestination}
                refreshing={loadingDest}
              />
              <button
                className="btn-ghost mt-3 !text-xs"
                onClick={() => setDraft((d) => (d ? { ...d, destination: undefined } : d))}
              >
                Change location
              </button>
            </div>
          )}
        </div>
      )}

      {detailTab === "current" && (
        <div className="space-y-3 border-t border-white/10 pt-4">
          <div className="rounded-xl border border-violet-400/40 bg-violet-500/[0.06] p-3">
            <div className="mb-1.5 flex items-center gap-2">
              <span>{phaseMeta[currentStage].emoji}</span>
              <span className="text-sm font-medium text-white">{phaseMeta[currentStage].label}</span>
              <span className="chip border-violet-400/40 bg-violet-500/10 text-[10px] text-violet-200">
                current
              </span>
            </div>
            <textarea
              className="input min-h-[90px]"
              value={draft.phaseNotes?.[currentStage] || ""}
              onChange={(e) => setPhaseNote(currentStage, e.target.value)}
              placeholder={phaseMeta[currentStage].placeholder}
            />

            {(contentStageFields[currentStage] || []).length > 0 && (
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {(contentStageFields[currentStage] || []).map((field) => (
                  <div key={field}>
                    <label className="label">{field}</label>
                    <input
                      className="input"
                      value={draft.phaseFieldValues?.[currentStage]?.[field] || ""}
                      onChange={(e) => setPhaseFieldValue(currentStage, field, e.target.value)}
                      placeholder={`Add ${field.toLowerCase()}...`}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {detailTab === "history" && (
        <div className="space-y-3 border-t border-white/10 pt-4">
          <div className="flex flex-wrap gap-1 rounded-xl border border-white/10 bg-white/[0.03] p-1">
            {statuses.map((s) => (
              <button
                key={s.id}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  historyStage === s.id
                    ? "bg-gradient-to-r from-violet-500/35 to-fuchsia-500/25 text-white"
                    : "text-white/55 hover:text-white"
                }`}
                onClick={() => setHistoryStage(s.id)}
              >
                {phaseMeta[s.id].emoji} {s.label}
              </button>
            ))}
          </div>

          <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
            <div className="mb-1.5 flex items-center gap-2">
              <span>{phaseMeta[historyStage].emoji}</span>
              <span className="text-sm font-medium text-white">{phaseMeta[historyStage].label}</span>
              {historyStage === currentStage && (
                <span className="chip border-violet-400/40 bg-violet-500/10 text-[10px] text-violet-200">
                  current
                </span>
              )}
            </div>
            <textarea
              className="input min-h-[70px]"
              value={draft.phaseNotes?.[historyStage] || ""}
              onChange={(e) => setPhaseNote(historyStage, e.target.value)}
              placeholder={phaseMeta[historyStage].placeholder}
            />
            {(contentStageFields[historyStage] || []).length > 0 && (
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {(contentStageFields[historyStage] || []).map((field) => (
                  <div key={field}>
                    <label className="label">{field}</label>
                    <input
                      className="input"
                      value={draft.phaseFieldValues?.[historyStage]?.[field] || ""}
                      onChange={(e) => setPhaseFieldValue(historyStage, field, e.target.value)}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {detailTab === "production" && (
        <div className="space-y-4 border-t border-white/10 pt-4">
          {/* Readiness + runtime + print */}
          <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
            <div className="mb-1 flex flex-wrap items-center justify-between gap-2 text-xs text-white/60">
              <span>Production readiness</span>
              <div className="flex items-center gap-3">
                <span>
                  {readiness.score}% ({readiness.done}/{readiness.total})
                </span>
                <span className="text-white/45">Est. runtime {formatRuntime(runtimeSec)}</span>
                <button
                  type="button"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-fuchsia-400/30 bg-fuchsia-500/10 px-2.5 py-1 text-xs font-medium text-fuchsia-200 transition hover:bg-fuchsia-500/20"
                  onClick={() => {
                    const script = buildScriptDraft({
                      title: draft.title,
                      hook: draft.hook,
                      talkingPoints: (prod.talkingPoints || []).map((t) => t.text),
                      shots: prod.shots || [],
                    });
                    set({
                      scriptBlocks: { ...(draft.scriptBlocks || {}), body: script },
                    });
                    setDetailTab("studio");
                  }}
                  title="Generate a script draft from your talking points & shots (fills Studio → Script Blocks)"
                >
                  <Wand2 size={13} /> Draft script
                </button>
                <button
                  type="button"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-400/30 bg-cyan-500/10 px-2.5 py-1 text-xs font-medium text-cyan-200 transition hover:bg-cyan-500/20"
                  onClick={printShootSheet}
                >
                  <Printer size={13} /> Print shoot sheet
                </button>
              </div>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-fuchsia-500 to-cyan-400"
                style={{ width: `${readiness.score}%` }}
              />
            </div>
          </div>

          {/* Shot list */}
          <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
            <div className="mb-2 flex items-center justify-between">
              <div className="text-sm font-semibold text-white">Shot List</div>
              <span className="text-xs text-white/45">
                {(prod.shots || []).filter((s) => s.done).length}/{(prod.shots || []).length} shot
                {(prod.shots || []).length === 1 ? "" : "s"} done
              </span>
            </div>
            <div className="space-y-2">
              {(prod.shots || []).map((s, i) => (
                <div key={s.id} className="rounded-lg border border-white/10 bg-white/[0.02] p-2.5">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-white/50">Shot {i + 1}</span>
                    <div className="flex items-center gap-1">
                      <button
                        className="rounded p-1 text-white/40 hover:text-white disabled:opacity-30"
                        disabled={i === 0}
                        onClick={() => setProd({ shots: moveInArray(prod.shots || [], i, -1) })}
                        title="Move up"
                      >
                        <ArrowUp size={14} />
                      </button>
                      <button
                        className="rounded p-1 text-white/40 hover:text-white disabled:opacity-30"
                        disabled={i === (prod.shots || []).length - 1}
                        onClick={() => setProd({ shots: moveInArray(prod.shots || [], i, 1) })}
                        title="Move down"
                      >
                        <ArrowDown size={14} />
                      </button>
                      <button
                        className="rounded p-1 text-white/40 hover:text-rose-400"
                        onClick={() =>
                          setProd({ shots: (prod.shots || []).filter((x) => x.id !== s.id) })
                        }
                        title="Remove shot"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    <input
                      className="input"
                      value={s.shotType}
                      placeholder="Shot type (e.g. Wide)"
                      onChange={(e) =>
                        setProd({
                          shots: (prod.shots || []).map((x) =>
                            x.id === s.id ? { ...x, shotType: e.target.value } : x
                          ),
                        })
                      }
                    />
                    <input
                      className="input"
                      value={s.angle || ""}
                      placeholder="Angle"
                      onChange={(e) =>
                        setProd({
                          shots: (prod.shots || []).map((x) =>
                            x.id === s.id ? { ...x, angle: e.target.value } : x
                          ),
                        })
                      }
                    />
                    <input
                      className="input"
                      value={s.movement || ""}
                      placeholder="Movement (e.g. Pan)"
                      onChange={(e) =>
                        setProd({
                          shots: (prod.shots || []).map((x) =>
                            x.id === s.id ? { ...x, movement: e.target.value } : x
                          ),
                        })
                      }
                    />
                    <input
                      className="input"
                      value={s.location || ""}
                      placeholder="Location"
                      onChange={(e) =>
                        setProd({
                          shots: (prod.shots || []).map((x) =>
                            x.id === s.id ? { ...x, location: e.target.value } : x
                          ),
                        })
                      }
                    />
                    <input
                      type="number"
                      className="input"
                      value={s.durationSec ?? ""}
                      placeholder="Duration (s)"
                      onChange={(e) =>
                        setProd({
                          shots: (prod.shots || []).map((x) =>
                            x.id === s.id
                              ? { ...x, durationSec: e.target.value ? Number(e.target.value) : undefined }
                              : x
                          ),
                        })
                      }
                    />
                    <div className="flex items-center gap-3">
                      <label className="flex items-center gap-1 text-xs text-white/60">
                        <input
                          type="checkbox"
                          checked={s.broll}
                          onChange={(e) =>
                            setProd({
                              shots: (prod.shots || []).map((x) =>
                                x.id === s.id ? { ...x, broll: e.target.checked } : x
                              ),
                            })
                          }
                        />
                        B-roll
                      </label>
                      <label className="flex items-center gap-1 text-xs text-white/60">
                        <input
                          type="checkbox"
                          checked={s.done}
                          onChange={(e) =>
                            setProd({
                              shots: (prod.shots || []).map((x) =>
                                x.id === s.id ? { ...x, done: e.target.checked } : x
                              ),
                            })
                          }
                        />
                        Done
                      </label>
                    </div>
                  </div>
                  <input
                    className="input mt-2"
                    value={s.description || ""}
                    placeholder="What happens in this shot?"
                    onChange={(e) =>
                      setProd({
                        shots: (prod.shots || []).map((x) =>
                          x.id === s.id ? { ...x, description: e.target.value } : x
                        ),
                      })
                    }
                  />
                  <input
                    className="input mt-2"
                    value={s.notes || ""}
                    placeholder="Notes (gear, framing, reference...)"
                    onChange={(e) =>
                      setProd({
                        shots: (prod.shots || []).map((x) =>
                          x.id === s.id ? { ...x, notes: e.target.value } : x
                        ),
                      })
                    }
                  />
                </div>
              ))}
              {(prod.shots || []).length === 0 && (
                <div className="rounded-lg border border-dashed border-white/10 p-3 text-center text-xs text-white/30">
                  No shots yet — add the shots you need to capture.
                </div>
              )}
            </div>
            <button
              className="btn-ghost mt-2 !text-xs"
              onClick={() =>
                setProd({
                  shots: [
                    ...(prod.shots || []),
                    { id: uid(), shotType: "", angle: "", broll: false, done: false },
                  ],
                })
              }
            >
              <Plus size={14} /> Add shot
            </button>
          </div>

          {/* Talking points */}
          <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
            <div className="mb-2 text-sm font-semibold text-white">Talking Points</div>
            <div className="space-y-1.5">
              {(prod.talkingPoints || []).map((t) => (
                <div key={t.id} className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={t.done}
                    onChange={(e) =>
                      setProd({
                        talkingPoints: (prod.talkingPoints || []).map((x) =>
                          x.id === t.id ? { ...x, done: e.target.checked } : x
                        ),
                      })
                    }
                  />
                  <input
                    className="input flex-1"
                    value={t.text}
                    onChange={(e) =>
                      setProd({
                        talkingPoints: (prod.talkingPoints || []).map((x) =>
                          x.id === t.id ? { ...x, text: e.target.value } : x
                        ),
                      })
                    }
                  />
                  <button
                    className="text-white/40 hover:text-rose-400"
                    onClick={() =>
                      setProd({
                        talkingPoints: (prod.talkingPoints || []).filter((x) => x.id !== t.id),
                      })
                    }
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
            <div className="mt-2 flex gap-2">
              <input
                className="input"
                value={talkDraft}
                placeholder="Add a thing you want to talk about"
                onChange={(e) => setTalkDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && talkDraft.trim()) {
                    setProd({
                      talkingPoints: [
                        ...(prod.talkingPoints || []),
                        { id: uid(), text: talkDraft.trim(), done: false },
                      ],
                    });
                    setTalkDraft("");
                  }
                }}
              />
              <button
                className="btn-ghost !px-2.5"
                onClick={() => {
                  const v = talkDraft.trim();
                  if (!v) return;
                  setProd({
                    talkingPoints: [
                      ...(prod.talkingPoints || []),
                      { id: uid(), text: v, done: false },
                    ],
                  });
                  setTalkDraft("");
                }}
              >
                <Plus size={14} />
              </button>
            </div>
          </div>

          {/* Action items */}
          <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
            <div className="mb-2 text-sm font-semibold text-white">To-Do / Action Items</div>
            <div className="space-y-1.5">
              {(prod.actionItems || []).map((a) => (
                <div key={a.id} className="grid grid-cols-1 items-center gap-2 sm:grid-cols-12">
                  <input
                    type="checkbox"
                    className="col-span-1"
                    checked={a.done}
                    onChange={(e) =>
                      setProd({
                        actionItems: (prod.actionItems || []).map((x) =>
                          x.id === a.id ? { ...x, done: e.target.checked } : x
                        ),
                      })
                    }
                  />
                  <input
                    className="input col-span-5"
                    value={a.text}
                    placeholder="Task"
                    onChange={(e) =>
                      setProd({
                        actionItems: (prod.actionItems || []).map((x) =>
                          x.id === a.id ? { ...x, text: e.target.value } : x
                        ),
                      })
                    }
                  />
                  <input
                    className="input col-span-3"
                    value={a.owner || ""}
                    placeholder="Owner"
                    onChange={(e) =>
                      setProd({
                        actionItems: (prod.actionItems || []).map((x) =>
                          x.id === a.id ? { ...x, owner: e.target.value } : x
                        ),
                      })
                    }
                  />
                  <input
                    type="date"
                    className="input col-span-2"
                    value={a.due || ""}
                    onChange={(e) =>
                      setProd({
                        actionItems: (prod.actionItems || []).map((x) =>
                          x.id === a.id ? { ...x, due: e.target.value || undefined } : x
                        ),
                      })
                    }
                  />
                  <button
                    className="col-span-1 text-white/40 hover:text-rose-400"
                    onClick={() =>
                      setProd({
                        actionItems: (prod.actionItems || []).filter((x) => x.id !== a.id),
                      })
                    }
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
            <div className="mt-2 flex gap-2">
              <input
                className="input"
                value={actionDraft}
                placeholder="Add a thing you want to do"
                onChange={(e) => setActionDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && actionDraft.trim()) {
                    setProd({
                      actionItems: [
                        ...(prod.actionItems || []),
                        { id: uid(), text: actionDraft.trim(), done: false },
                      ],
                    });
                    setActionDraft("");
                  }
                }}
              />
              <button
                className="btn-ghost !px-2.5"
                onClick={() => {
                  const v = actionDraft.trim();
                  if (!v) return;
                  setProd({
                    actionItems: [
                      ...(prod.actionItems || []),
                      { id: uid(), text: v, done: false },
                    ],
                  });
                  setActionDraft("");
                }}
              >
                <Plus size={14} />
              </button>
            </div>
          </div>

          {/* Gear + Wardrobe */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
              <div className="mb-2 text-sm font-semibold text-white">Gear / Equipment</div>
              <div className="space-y-1.5">
                {(prod.gear || []).map((g) => (
                  <div key={g.id} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={g.packed}
                      onChange={(e) =>
                        setProd({
                          gear: (prod.gear || []).map((x) =>
                            x.id === g.id ? { ...x, packed: e.target.checked } : x
                          ),
                        })
                      }
                    />
                    <input
                      className="input flex-1"
                      value={g.label}
                      onChange={(e) =>
                        setProd({
                          gear: (prod.gear || []).map((x) =>
                            x.id === g.id ? { ...x, label: e.target.value } : x
                          ),
                        })
                      }
                    />
                    <button
                      className="text-white/40 hover:text-rose-400"
                      onClick={() =>
                        setProd({ gear: (prod.gear || []).filter((x) => x.id !== g.id) })
                      }
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
              <div className="mt-2 flex gap-2">
                <input
                  className="input"
                  value={gearDraft}
                  placeholder="Add gear"
                  onChange={(e) => setGearDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && gearDraft.trim()) {
                      setProd({
                        gear: [...(prod.gear || []), { id: uid(), label: gearDraft.trim(), packed: false }],
                      });
                      setGearDraft("");
                    }
                  }}
                />
                <button
                  className="btn-ghost !px-2.5"
                  onClick={() => {
                    const v = gearDraft.trim();
                    if (!v) return;
                    setProd({ gear: [...(prod.gear || []), { id: uid(), label: v, packed: false }] });
                    setGearDraft("");
                  }}
                >
                  <Plus size={14} />
                </button>
              </div>
            </div>

            <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
              <div className="mb-2 text-sm font-semibold text-white">Wardrobe / Props</div>
              <div className="space-y-1.5">
                {(prod.wardrobe || []).map((w) => (
                  <div key={w.id} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={w.done}
                      onChange={(e) =>
                        setProd({
                          wardrobe: (prod.wardrobe || []).map((x) =>
                            x.id === w.id ? { ...x, done: e.target.checked } : x
                          ),
                        })
                      }
                    />
                    <input
                      className="input flex-1"
                      value={w.label}
                      onChange={(e) =>
                        setProd({
                          wardrobe: (prod.wardrobe || []).map((x) =>
                            x.id === w.id ? { ...x, label: e.target.value } : x
                          ),
                        })
                      }
                    />
                    <button
                      className="text-white/40 hover:text-rose-400"
                      onClick={() =>
                        setProd({ wardrobe: (prod.wardrobe || []).filter((x) => x.id !== w.id) })
                      }
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
              <div className="mt-2 flex gap-2">
                <input
                  className="input"
                  value={wardrobeDraft}
                  placeholder="Add wardrobe / prop"
                  onChange={(e) => setWardrobeDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && wardrobeDraft.trim()) {
                      setProd({
                        wardrobe: [
                          ...(prod.wardrobe || []),
                          { id: uid(), label: wardrobeDraft.trim(), done: false },
                        ],
                      });
                      setWardrobeDraft("");
                    }
                  }}
                />
                <button
                  className="btn-ghost !px-2.5"
                  onClick={() => {
                    const v = wardrobeDraft.trim();
                    if (!v) return;
                    setProd({
                      wardrobe: [...(prod.wardrobe || []), { id: uid(), label: v, done: false }],
                    });
                    setWardrobeDraft("");
                  }}
                >
                  <Plus size={14} />
                </button>
              </div>
            </div>
          </div>

          {/* Locations */}
          <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
            <div className="mb-2 text-sm font-semibold text-white">Locations</div>
            <div className="space-y-2">
              {(prod.locations || []).map((l) => (
                <div key={l.id} className="grid grid-cols-1 items-center gap-2 sm:grid-cols-12">
                  <input
                    className="input col-span-5"
                    value={l.name}
                    placeholder="Location name"
                    onChange={(e) =>
                      setProd({
                        locations: (prod.locations || []).map((x) =>
                          x.id === l.id ? { ...x, name: e.target.value } : x
                        ),
                      })
                    }
                  />
                  <input
                    className="input col-span-2"
                    value={l.time || ""}
                    placeholder="Time"
                    onChange={(e) =>
                      setProd({
                        locations: (prod.locations || []).map((x) =>
                          x.id === l.id ? { ...x, time: e.target.value } : x
                        ),
                      })
                    }
                  />
                  <input
                    className="input col-span-4"
                    value={l.notes || ""}
                    placeholder="Notes"
                    onChange={(e) =>
                      setProd({
                        locations: (prod.locations || []).map((x) =>
                          x.id === l.id ? { ...x, notes: e.target.value } : x
                        ),
                      })
                    }
                  />
                  <button
                    className="col-span-1 text-white/40 hover:text-rose-400"
                    onClick={() =>
                      setProd({ locations: (prod.locations || []).filter((x) => x.id !== l.id) })
                    }
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
            <div className="mt-2 flex gap-2">
              <input
                className="input"
                value={locationDraft}
                placeholder="Add a location"
                onChange={(e) => setLocationDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && locationDraft.trim()) {
                    setProd({
                      locations: [
                        ...(prod.locations || []),
                        { id: uid(), name: locationDraft.trim() },
                      ],
                    });
                    setLocationDraft("");
                  }
                }}
              />
              <button
                className="btn-ghost !px-2.5"
                onClick={() => {
                  const v = locationDraft.trim();
                  if (!v) return;
                  setProd({ locations: [...(prod.locations || []), { id: uid(), name: v }] });
                  setLocationDraft("");
                }}
              >
                <Plus size={14} />
              </button>
            </div>
          </div>

          {/* Call sheet */}
          <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
            <div className="mb-2 text-sm font-semibold text-white">Call Sheet</div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <div>
                <label className="label">Shoot date</label>
                <input
                  type="date"
                  className="input"
                  value={prod.callSheet?.date || ""}
                  onChange={(e) =>
                    setProd({ callSheet: { ...(prod.callSheet || {}), date: e.target.value || undefined } })
                  }
                />
              </div>
              <div>
                <label className="label">Call time</label>
                <input
                  type="time"
                  className="input"
                  value={prod.callSheet?.callTime || ""}
                  onChange={(e) =>
                    setProd({ callSheet: { ...(prod.callSheet || {}), callTime: e.target.value || undefined } })
                  }
                />
              </div>
              <div>
                <label className="label">Wrap time</label>
                <input
                  type="time"
                  className="input"
                  value={prod.callSheet?.wrapTime || ""}
                  onChange={(e) =>
                    setProd({ callSheet: { ...(prod.callSheet || {}), wrapTime: e.target.value || undefined } })
                  }
                />
              </div>
            </div>
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div>
                <label className="label">Location name</label>
                <input
                  className="input"
                  value={prod.callSheet?.locationName || ""}
                  onChange={(e) =>
                    setProd({ callSheet: { ...(prod.callSheet || {}), locationName: e.target.value } })
                  }
                />
              </div>
              <div>
                <label className="label">Address</label>
                <input
                  className="input"
                  value={prod.callSheet?.address || ""}
                  onChange={(e) =>
                    setProd({ callSheet: { ...(prod.callSheet || {}), address: e.target.value } })
                  }
                />
              </div>
            </div>
            <label className="label mt-2">Notes</label>
            <textarea
              className="input min-h-[60px]"
              value={prod.callSheet?.notes || ""}
              onChange={(e) =>
                setProd({ callSheet: { ...(prod.callSheet || {}), notes: e.target.value } })
              }
              placeholder="Parking, permits, weather backup, contacts..."
            />
            <div className="mt-3">
              <div className="label">Contacts</div>
              <div className="space-y-2">
                {(prod.callSheet?.contacts || []).map((c) => (
                  <div key={c.id} className="grid grid-cols-1 items-center gap-2 sm:grid-cols-12">
                    <input
                      className="input col-span-4"
                      value={c.name}
                      placeholder="Name"
                      onChange={(e) =>
                        setProd({
                          callSheet: {
                            ...(prod.callSheet || {}),
                            contacts: (prod.callSheet?.contacts || []).map((x) =>
                              x.id === c.id ? { ...x, name: e.target.value } : x
                            ),
                          },
                        })
                      }
                    />
                    <input
                      className="input col-span-4"
                      value={c.role || ""}
                      placeholder="Role"
                      onChange={(e) =>
                        setProd({
                          callSheet: {
                            ...(prod.callSheet || {}),
                            contacts: (prod.callSheet?.contacts || []).map((x) =>
                              x.id === c.id ? { ...x, role: e.target.value } : x
                            ),
                          },
                        })
                      }
                    />
                    <input
                      className="input col-span-3"
                      value={c.phone || ""}
                      placeholder="Phone"
                      onChange={(e) =>
                        setProd({
                          callSheet: {
                            ...(prod.callSheet || {}),
                            contacts: (prod.callSheet?.contacts || []).map((x) =>
                              x.id === c.id ? { ...x, phone: e.target.value } : x
                            ),
                          },
                        })
                      }
                    />
                    <button
                      className="col-span-1 text-white/40 hover:text-rose-400"
                      onClick={() =>
                        setProd({
                          callSheet: {
                            ...(prod.callSheet || {}),
                            contacts: (prod.callSheet?.contacts || []).filter((x) => x.id !== c.id),
                          },
                        })
                      }
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
              <button
                className="btn-ghost mt-2 !text-xs"
                onClick={() =>
                  setProd({
                    callSheet: {
                      ...(prod.callSheet || {}),
                      contacts: [
                        ...(prod.callSheet?.contacts || []),
                        { id: uid(), name: "" },
                      ],
                    },
                  })
                }
              >
                <Plus size={14} /> Add contact
              </button>
            </div>
          </div>
        </div>
      )}

      {detailTab === "studio" && (
        <div className="space-y-4 border-t border-white/10 pt-4">
          <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
            <div className="mb-2 text-sm font-semibold text-white">Shot Planner</div>
            <div className="space-y-2">
              {(draft.shotPlan || []).map((s) => (
                <div key={s.id} className="grid grid-cols-12 gap-2">
                  <input
                    className="input col-span-3"
                    value={s.shotType}
                    placeholder="Shot type"
                    onChange={(e) =>
                      set({
                        shotPlan: (draft.shotPlan || []).map((x) =>
                          x.id === s.id ? { ...x, shotType: e.target.value } : x
                        ),
                      })
                    }
                  />
                  <input
                    className="input col-span-3"
                    value={s.angle}
                    placeholder="Angle"
                    onChange={(e) =>
                      set({
                        shotPlan: (draft.shotPlan || []).map((x) =>
                          x.id === s.id ? { ...x, angle: e.target.value } : x
                        ),
                      })
                    }
                  />
                  <input
                    type="number"
                    className="input col-span-2"
                    value={s.durationSec ?? ""}
                    placeholder="Secs"
                    onChange={(e) =>
                      set({
                        shotPlan: (draft.shotPlan || []).map((x) =>
                          x.id === s.id
                            ? { ...x, durationSec: e.target.value ? Number(e.target.value) : undefined }
                            : x
                        ),
                      })
                    }
                  />
                  <label className="col-span-2 flex items-center gap-1 text-xs text-white/60">
                    <input
                      type="checkbox"
                      checked={s.broll}
                      onChange={(e) =>
                        set({
                          shotPlan: (draft.shotPlan || []).map((x) =>
                            x.id === s.id ? { ...x, broll: e.target.checked } : x
                          ),
                        })
                      }
                    />
                    B-roll
                  </label>
                  <label className="col-span-1 flex items-center gap-1 text-xs text-white/60">
                    <input
                      type="checkbox"
                      checked={s.done}
                      onChange={(e) =>
                        set({
                          shotPlan: (draft.shotPlan || []).map((x) =>
                            x.id === s.id ? { ...x, done: e.target.checked } : x
                          ),
                        })
                      }
                    />
                    Done
                  </label>
                  <button
                    className="col-span-1 text-white/40 hover:text-rose-400"
                    onClick={() => set({ shotPlan: (draft.shotPlan || []).filter((x) => x.id !== s.id) })}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
            <button
              className="btn-ghost mt-2 !text-xs"
              onClick={() =>
                set({
                  shotPlan: [
                    ...(draft.shotPlan || []),
                    { id: uid(), shotType: "", angle: "", durationSec: undefined, broll: false, done: false },
                  ],
                })
              }
            >
              Add shot
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
              <div className="mb-1 text-sm font-semibold text-white">Script Blocks</div>
              <label className="label">Hook</label>
              <textarea
                className="input min-h-[70px]"
                value={draft.scriptBlocks?.hook || ""}
                onChange={(e) =>
                  set({ scriptBlocks: { ...(draft.scriptBlocks || {}), hook: e.target.value } })
                }
              />
              <label className="label">Body</label>
              <textarea
                className="input min-h-[90px]"
                value={draft.scriptBlocks?.body || ""}
                onChange={(e) =>
                  set({ scriptBlocks: { ...(draft.scriptBlocks || {}), body: e.target.value } })
                }
              />
              <label className="label">CTA</label>
              <textarea
                className="input min-h-[60px]"
                value={draft.scriptBlocks?.cta || ""}
                onChange={(e) =>
                  set({ scriptBlocks: { ...(draft.scriptBlocks || {}), cta: e.target.value } })
                }
              />
              <div className="mt-1 text-xs text-white/40">
                Est. words:{" "}
                {`${(draft.scriptBlocks?.hook || "").split(/\s+/).filter(Boolean).length +
                  (draft.scriptBlocks?.body || "").split(/\s+/).filter(Boolean).length +
                  (draft.scriptBlocks?.cta || "").split(/\s+/).filter(Boolean).length}`}
              </div>
            </div>

            <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
              <div className="mb-1 text-sm font-semibold text-white">Thumbnail Lab</div>
              <label className="label">Style notes</label>
              <textarea
                className="input min-h-[60px]"
                value={draft.thumbnailLab?.styleNotes || ""}
                onChange={(e) =>
                  set({ thumbnailLab: { ...(draft.thumbnailLab || {}), styleNotes: e.target.value } })
                }
              />
              <label className="label">Title options (one per line)</label>
              <textarea
                className="input min-h-[90px]"
                value={(draft.thumbnailLab?.titleOptions || []).join("\n")}
                onChange={(e) =>
                  set({
                    thumbnailLab: {
                      ...(draft.thumbnailLab || {}),
                      titleOptions: e.target.value.split("\n").map((x) => x.trim()).filter(Boolean),
                    },
                  })
                }
              />
              <label className="label">Thumbnail text options (one per line)</label>
              <textarea
                className="input min-h-[70px]"
                value={(draft.thumbnailLab?.textOptions || []).join("\n")}
                onChange={(e) =>
                  set({
                    thumbnailLab: {
                      ...(draft.thumbnailLab || {}),
                      textOptions: e.target.value.split("\n").map((x) => x.trim()).filter(Boolean),
                    },
                  })
                }
              />
            </div>

            <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
              <div className="mb-1 text-sm font-semibold text-white">SEO & Hashtags</div>
              <div className="flex gap-2">
                <input
                  className="input"
                  value={keywordDraft}
                  placeholder="Add keyword"
                  onChange={(e) => setKeywordDraft(e.target.value)}
                />
                <button
                  className="btn-ghost !px-2.5"
                  onClick={() => {
                    const v = keywordDraft.trim();
                    if (!v) return;
                    set({
                      seoPack: {
                        ...(draft.seoPack || {}),
                        keywords: Array.from(new Set([...(draft.seoPack?.keywords || []), v])),
                      },
                    });
                    setKeywordDraft("");
                  }}
                >
                  +
                </button>
              </div>
              <div className="mt-2 flex flex-wrap gap-1">
                {(draft.seoPack?.keywords || []).map((k) => (
                  <span key={k} className="chip border-white/10 text-white/65">
                    {k}
                  </span>
                ))}
              </div>
              <div className="mt-2 flex gap-2">
                <input
                  className="input"
                  value={hashtagDraft}
                  placeholder={`Add hashtag for ${draft.platform}`}
                  onChange={(e) => setHashtagDraft(e.target.value)}
                />
                <button
                  className="btn-ghost !px-2.5"
                  onClick={() => {
                    const v = hashtagDraft.trim();
                    if (!v) return;
                    const key = draft.platform;
                    const curr = draft.seoPack?.hashtagsByPlatform?.[key] || [];
                    set({
                      seoPack: {
                        ...(draft.seoPack || {}),
                        hashtagsByPlatform: {
                          ...(draft.seoPack?.hashtagsByPlatform || {}),
                          [key]: Array.from(new Set([...curr, v])),
                        },
                      },
                    });
                    setHashtagDraft("");
                  }}
                >
                  +
                </button>
              </div>
              <div className="mt-2 flex flex-wrap gap-1">
                {(draft.seoPack?.hashtagsByPlatform?.[draft.platform] || []).map((h) => (
                  <span key={h} className="chip border-white/10 text-white/65">
                    {h}
                  </span>
                ))}
              </div>
              <div className="mt-3">
                <div className="label">Title checklist</div>
                {TITLE_CHECKLIST.map((key) => (
                  <label key={key} className="mb-1 flex items-center gap-2 text-xs text-white/65">
                    <input
                      type="checkbox"
                      checked={!!draft.seoPack?.titleChecklist?.[key]}
                      onChange={(e) => setTitleChecklist(key, e.target.checked)}
                    />
                    {key}
                  </label>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
              <div className="mb-1 text-sm font-semibold text-white">Publishing Checklist</div>
              {(DEFAULT_STAGE_CHECKLIST[currentStage] || []).map((key) => (
                <label key={key} className="mb-1 flex items-center gap-2 text-xs text-white/70">
                  <input
                    type="checkbox"
                    checked={!!draft.publishingChecklist?.[currentStage]?.[key]}
                    onChange={(e) => setStageChecklist(currentStage, key, e.target.checked)}
                  />
                  {key}
                </label>
              ))}
            </div>

            <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
              <div className="mb-1 text-sm font-semibold text-white">Assets</div>
              <label className="label">Raw footage folder</label>
              <input
                className="input"
                value={draft.assetLinks?.rawFolder || ""}
                onChange={(e) => set({ assetLinks: { ...(draft.assetLinks || {}), rawFolder: e.target.value } })}
              />
              <label className="label">Project file</label>
              <input
                className="input"
                value={draft.assetLinks?.projectFile || ""}
                onChange={(e) => set({ assetLinks: { ...(draft.assetLinks || {}), projectFile: e.target.value } })}
              />
              <label className="label">Final export link</label>
              <input
                className="input"
                value={draft.assetLinks?.finalExport || ""}
                onChange={(e) => set({ assetLinks: { ...(draft.assetLinks || {}), finalExport: e.target.value } })}
              />
              <div className="mt-2 flex gap-2">
                <input
                  className="input"
                  value={refDraft}
                  placeholder="Add reference URL"
                  onChange={(e) => setRefDraft(e.target.value)}
                />
                <button
                  className="btn-ghost !px-2.5"
                  onClick={() => {
                    const v = refDraft.trim();
                    if (!v) return;
                    set({
                      assetLinks: {
                        ...(draft.assetLinks || {}),
                        references: [...(draft.assetLinks?.references || []), v],
                      },
                    });
                    setRefDraft("");
                  }}
                >
                  +
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
              <div className="mb-1 text-sm font-semibold text-white">Collab</div>
              <label className="label">Brand</label>
              <input
                className="input"
                value={draft.collabInfo?.brand || ""}
                onChange={(e) => set({ collabInfo: { ...(draft.collabInfo || {}), brand: e.target.value } })}
              />
              <label className="label">Deliverables</label>
              <input
                className="input"
                value={draft.collabInfo?.deliverables || ""}
                onChange={(e) => set({ collabInfo: { ...(draft.collabInfo || {}), deliverables: e.target.value } })}
              />
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <input
                  type="date"
                  className="input"
                  value={draft.collabInfo?.deadline || ""}
                  onChange={(e) => set({ collabInfo: { ...(draft.collabInfo || {}), deadline: e.target.value } })}
                />
                <select
                  className="input"
                  value={draft.collabInfo?.approvalStatus || "pending"}
                  onChange={(e) =>
                    set({
                      collabInfo: {
                        ...(draft.collabInfo || {}),
                        approvalStatus: e.target.value as "pending" | "approved" | "changes_requested",
                      },
                    })
                  }
                >
                  <option value="pending">Approval pending</option>
                  <option value="approved">Approved</option>
                  <option value="changes_requested">Changes requested</option>
                </select>
                <select
                  className="input"
                  value={draft.collabInfo?.paymentStatus || "pending"}
                  onChange={(e) =>
                    set({
                      collabInfo: {
                        ...(draft.collabInfo || {}),
                        paymentStatus: e.target.value as "pending" | "invoiced" | "paid",
                      },
                    })
                  }
                >
                  <option value="pending">Payment pending</option>
                  <option value="invoiced">Invoiced</option>
                  <option value="paid">Paid</option>
                </select>
              </div>
            </div>

          </div>

          <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
            <div className="mb-2 text-sm font-semibold text-white">Repurpose Planner</div>
            <div className="space-y-2">
              {(draft.repurposePlan || []).map((r) => (
                <div key={r.id} className="grid grid-cols-12 gap-2">
                  <select
                    className="input col-span-3"
                    value={r.platform}
                    onChange={(e) =>
                      set({
                        repurposePlan: (draft.repurposePlan || []).map((x) =>
                          x.id === r.id ? { ...x, platform: e.target.value } : x
                        ),
                      })
                    }
                  >
                    {platforms.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                  <select
                    className="input col-span-3"
                    value={r.format}
                    onChange={(e) =>
                      set({
                        repurposePlan: (draft.repurposePlan || []).map((x) =>
                          x.id === r.id ? { ...x, format: e.target.value } : x
                        ),
                      })
                    }
                  >
                    {(platforms.find((p) => p.id === r.platform)?.formats || []).map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                  </select>
                  <select
                    className="input col-span-2"
                    value={r.status}
                    onChange={(e) =>
                      set({
                        repurposePlan: (draft.repurposePlan || []).map((x) =>
                          x.id === r.id
                            ? { ...x, status: e.target.value as "planned" | "drafting" | "editing" | "posted" }
                            : x
                        ),
                      })
                    }
                  >
                    <option value="planned">Planned</option>
                    <option value="drafting">Drafting</option>
                    <option value="editing">Editing</option>
                    <option value="posted">Posted</option>
                  </select>
                  <input
                    className="input col-span-3"
                    value={r.notes || ""}
                    placeholder="Notes"
                    onChange={(e) =>
                      set({
                        repurposePlan: (draft.repurposePlan || []).map((x) =>
                          x.id === r.id ? { ...x, notes: e.target.value } : x
                        ),
                      })
                    }
                  />
                  <button
                    className="col-span-1 text-white/40 hover:text-rose-400"
                    onClick={() =>
                      set({ repurposePlan: (draft.repurposePlan || []).filter((x) => x.id !== r.id) })
                    }
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
            <button
              className="btn-ghost mt-2 !text-xs"
              onClick={() =>
                set({
                  repurposePlan: [
                    ...(draft.repurposePlan || []),
                    {
                      id: uid(),
                      platform: draft.platform,
                      format: draft.format,
                      status: "planned",
                      notes: "",
                    },
                  ],
                })
              }
            >
              Add repurpose output
            </button>
          </div>

          <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
            <div className="mb-2 flex items-center justify-between">
              <div className="text-sm font-semibold text-white">Experiment</div>
              {draft.experiment?.result && (
                <span
                  className="chip text-[11px] font-bold"
                  style={
                    draft.experiment.result === "win"
                      ? { borderColor: "#34d39955", background: "#34d39922", color: "#34d399" }
                      : draft.experiment.result === "lose"
                      ? { borderColor: "#f43f5e55", background: "#f43f5e22", color: "#fb7185" }
                      : { borderColor: "#94a3b855", background: "#94a3b822", color: "#cbd5e1" }
                  }
                >
                  {draft.experiment.result === "win"
                    ? "✓ Win"
                    : draft.experiment.result === "lose"
                    ? "✗ Lose"
                    : "Inconclusive"}
                </span>
              )}
            </div>
            <input
              className="input"
              value={draft.experiment?.hypothesis || ""}
              placeholder="Hypothesis — e.g. A shorter intro increases views"
              onChange={(e) => setExperiment({ hypothesis: e.target.value })}
            />
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div>
                <label className="label">Metric to judge</label>
                <select
                  className="input"
                  value={draft.experiment?.metric || "views"}
                  onChange={(e) =>
                    setExperiment({ metric: e.target.value as "views" | "engagement" | "reach" })
                  }
                >
                  <option value="views">Views</option>
                  <option value="engagement">Engagement rate</option>
                  <option value="reach">Reach</option>
                </select>
              </div>
              <div>
                <label className="label">Baseline to beat (optional)</label>
                <input
                  type="number"
                  className="input"
                  value={draft.experiment?.baseline ?? ""}
                  placeholder="Leave blank to compare to your average"
                  onChange={(e) =>
                    setExperiment({ baseline: e.target.value ? Number(e.target.value) : undefined })
                  }
                />
              </div>
            </div>
            {draft.experiment?.notes && (
              <div className="mt-2 text-xs text-white/50">{draft.experiment.notes}</div>
            )}
            <button
              className="btn-ghost mt-2 !text-xs"
              onClick={evaluateExperiment}
              disabled={!draft.experiment?.hypothesis?.trim()}
              title="Compare this video's published metric to the baseline / your average"
            >
              Evaluate result
            </button>
          </div>

          <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
            <div className="mb-2 text-sm font-semibold text-white">Version History</div>
            <div className="space-y-1 text-xs text-white/60">
              <div>Created: {new Date(draft.createdAt).toLocaleString()}</div>
              <div>Updated: {new Date(draft.updatedAt).toLocaleString()}</div>
              {(draft.statusHistory || []).length === 0 ? (
                <div>No status transitions recorded yet.</div>
              ) : (
                (draft.statusHistory || []).map((h, i) => (
                  <div key={`${h.status}-${h.at}-${i}`}>
                    {statuses.find((s) => s.id === h.status)?.label || h.status} at{" "}
                    {new Date(h.at).toLocaleString()}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      <AIAssistModal
        open={assistOpen}
        onClose={() => setAssistOpen(false)}
        title={draft.title}
        pillar={pillar?.name}
        platform={platformName(platforms, draft.platform)}
        format={formatName(platforms, draft.platform, draft.format)}
        initialIdea={draft.phaseNotes?.idea || ""}
        onApplyHook={(h) => set({ hook: h })}
        onSaveToNotes={(md) =>
          setPhaseNote(
            "scripting",
            draft.phaseNotes?.scripting
              ? `${draft.phaseNotes.scripting}\n\n${md}`
              : md
          )
        }
      />

      {createPortal(
        <ShootSheetPrint
          item={draft}
          ticket={`CON-${draft.number ?? "?"}`}
          platformLabel={platformName(platforms, draft.platform)}
          formatLabel={formatName(platforms, draft.platform, draft.format)}
        />,
        document.body
      )}
    </Modal>
  );
}
