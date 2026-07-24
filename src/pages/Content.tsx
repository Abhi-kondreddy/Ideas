import { useState, useRef, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Plus,
  Trash2,
  Lightbulb,
  Sparkles,
  SlidersHorizontal,
  X,
  Check,
  Search,
  ChevronsUp,
  Equal,
  ChevronDown,
  Layers,
  ArrowRight,
  Wand2,
  CheckSquare,
  Square,
} from "lucide-react";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  useDroppable,
  closestCorners,
  type DragStartEvent,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  useSortable,
  arrayMove,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import Modal from "../components/Modal";
import ContentDetailModal from "../components/ContentDetailModal";
import AIAssistModal from "../components/AIAssistModal";
import SeriesModal from "../components/SeriesModal";
import SeriesSelect from "../components/SeriesSelect";
import PillarBadge from "../components/PillarBadge";
import { useStore } from "../store/useStore";
import {
  pillarById,
  platformIcon,
  platformName,
  formatName,
  firstFormatId,
  studioCompleteness,
} from "../lib";
import type { ContentStatus, ContentPriority, ContentItem, Idea, Pillar, PlatformDef } from "../types";

const statuses: { id: ContentStatus; label: string }[] = [
  { id: "idea", label: "Idea" },
  { id: "scripting", label: "Scripting" },
  { id: "filming", label: "Filming" },
  { id: "editing", label: "Editing" },
  { id: "scheduled", label: "Scheduled" },
  { id: "posted", label: "Posted" },
];

const PRIORITIES: ContentPriority[] = ["high", "medium", "low"];
const priorityMeta: Record<
  ContentPriority,
  { label: string; color: string; Icon: typeof ChevronsUp }
> = {
  high: { label: "High", color: "#f43f5e", Icon: ChevronsUp },
  medium: { label: "Medium", color: "#fbbf24", Icon: Equal },
  low: { label: "Low", color: "#38bdf8", Icon: ChevronDown },
};
const nextPriority = (p: ContentPriority): ContentPriority =>
  p === "high" ? "medium" : p === "medium" ? "low" : "high";

const nextStatus = (s: ContentStatus): ContentStatus => {
  const idx = statuses.findIndex((x) => x.id === s);
  return statuses[Math.min(statuses.length - 1, idx + 1)].id;
};

type GroupKey = "status" | "pillarId" | "platform" | "priority";
const groupOptions: { key: GroupKey; label: string }[] = [
  { key: "status", label: "Status" },
  { key: "pillarId", label: "Pillar" },
  { key: "platform", label: "Platform" },
  { key: "priority", label: "Priority" },
];

interface ColumnDef {
  value: string;
  label: string;
  icon?: string;
  color?: string;
}

const groupValueOf = (item: ContentItem, key: GroupKey): string => {
  if (key === "status") return item.status;
  if (key === "pillarId") return item.pillarId;
  if (key === "platform") return item.platform;
  return item.priority ?? "medium";
};

const columnDefs = (
  key: GroupKey,
  pillars: Pillar[],
  platforms: PlatformDef[]
): ColumnDef[] => {
  if (key === "status") return statuses.map((s) => ({ value: s.id, label: s.label }));
  if (key === "pillarId")
    return pillars.map((p) => ({ value: p.id, label: p.name, icon: p.icon, color: p.color }));
  if (key === "platform")
    return platforms.map((p) => ({ value: p.id, label: p.name, icon: p.icon, color: p.color }));
  return PRIORITIES.map((p) => ({
    value: p,
    label: priorityMeta[p].label,
    color: priorityMeta[p].color,
  }));
};

export default function Content() {
  const {
    pillars,
    platforms,
    content,
    trips,
    addContent,
    setContentPriority,
    setContentStatus,
    updateContent,
    applyBoard,
    removeContent,
    ideas,
    addIdea,
    removeIdea,
    promoteIdea,
  } = useStore();

  const [selectMode, setSelectMode] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const toggleSelect = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  const clearSelection = () => setSelected(new Set());

  const [open, setOpen] = useState(false);
  const [ideaText, setIdeaText] = useState("");
  const [ideaPillar, setIdeaPillar] = useState(pillars[0]?.id ?? "");
  const [title, setTitle] = useState("");
  const [pillarId, setPillarId] = useState(pillars[0]?.id ?? "");
  const [platform, setPlatform] = useState(platforms[0]?.id ?? "");
  const [format, setFormat] = useState(firstFormatId(platforms, platforms[0]?.id));
  const [hook, setHook] = useState("");
  const [targetDate, setTargetDate] = useState("");
  const [priority, setPriority] = useState<ContentPriority>("medium");
  const [tagsText, setTagsText] = useState("");
  const [series, setSeries] = useState("");

  const [groupBy, setGroupBy] = useState<GroupKey>("status");
  // Manual board order only makes sense within the grouping it was set in.
  // Remember which grouping the current boardOrder applies to so switching
  // "Group by" doesn't show a confusing order carried over from another axis.
  const [orderGroup, setOrderGroup] = useState<GroupKey>(() => {
    try {
      return (localStorage.getItem("creator-os-board-group") as GroupKey) || "status";
    } catch {
      return "status";
    }
  });
  const [query, setQuery] = useState("");
  const [filterPlatform, setFilterPlatform] = useState("");
  const [filterFormat, setFilterFormat] = useState("");
  const [filterPillar, setFilterPillar] = useState("");
  const [filterPriority, setFilterPriority] = useState("");
  // "" = all, "any" = only trip-tied videos, "<tripId>" = a specific trip.
  const [filterTrip, setFilterTrip] = useState("");
  const [filterOpen, setFilterOpen] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [seriesOpen, setSeriesOpen] = useState(false);
  const [assistIdea, setAssistIdea] = useState<Idea | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const filterRef = useRef<HTMLDivElement>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } })
  );

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (filterRef.current && !filterRef.current.contains(e.target as Node)) {
        setFilterOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => e.key === "Escape" && setFilterOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onEsc);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onEsc);
    };
  }, []);

  const activePlatform = platforms.find((p) => p.id === platform);
  const selectedPlatformObj = platforms.find((p) => p.id === filterPlatform);
  const selectedPillarObj = pillars.find((p) => p.id === filterPillar);
  const activeCount = [
    filterPlatform,
    filterFormat,
    filterPillar,
    filterPriority,
    filterTrip,
  ].filter(Boolean).length;

  const filterFormatOptions = filterPlatform
    ? platforms.find((p) => p.id === filterPlatform)?.formats ?? []
    : Array.from(
        new Map(platforms.flatMap((p) => p.formats).map((f) => [f.id, f])).values()
      );

  const q = query.trim().toLowerCase();
  const filteredContent = useMemo(
    () =>
      content.filter(
        (c) =>
          (!filterPlatform || c.platform === filterPlatform) &&
          (!filterFormat || c.format === filterFormat) &&
          (!filterPillar || c.pillarId === filterPillar) &&
          (!filterPriority || (c.priority ?? "medium") === filterPriority) &&
          (filterTrip === "" ||
            (filterTrip === "any" ? !!c.tripId : c.tripId === filterTrip)) &&
          (!q ||
            c.title.toLowerCase().includes(q) ||
            (c.hook || "").toLowerCase().includes(q) ||
            `con-${c.number ?? ""}`.includes(q) ||
            (c.tags || []).some((t) => t.toLowerCase().includes(q)))
      ),
    [content, filterPlatform, filterFormat, filterPillar, filterPriority, filterTrip, q]
  );

  const columns = useMemo(() => {
    const defs = columnDefs(groupBy, pillars, platforms);
    // Honour manual boardOrder only when viewing the grouping it was set in;
    // otherwise fall back to newest-first so the order is never surprising.
    const orderKey = (c: ContentItem) =>
      groupBy === orderGroup && typeof c.boardOrder === "number"
        ? c.boardOrder
        : -new Date(c.createdAt).getTime();
    return defs.map((def) => ({
      ...def,
      items: filteredContent
        .filter((c) => groupValueOf(c, groupBy) === def.value)
        .sort((a, b) => orderKey(a) - orderKey(b)),
    }));
  }, [groupBy, orderGroup, filteredContent, pillars, platforms]);

  const filtersActive = !!(
    filterPlatform ||
    filterFormat ||
    filterPillar ||
    filterPriority ||
    filterTrip
  );

  const activeItem = activeId ? content.find((c) => c.id === activeId) || null : null;

  const onDragStart = (e: DragStartEvent) => setActiveId(String(e.active.id));

  // Persist the manual order and remember which grouping it belongs to.
  const commitOrder = (value: string, ids: string[]) => {
    setOrderGroup(groupBy);
    try {
      localStorage.setItem("creator-os-board-group", groupBy);
    } catch {
      /* ignore */
    }
    applyBoard(groupBy, value, ids);
  };

  const onDragEnd = (e: DragEndEvent) => {
    setActiveId(null);
    const { active, over } = e;
    if (!over) return;
    const activeCardId = String(active.id);
    const overId = String(over.id);
    if (activeCardId === overId) return;

    const activeItemRow = content.find((c) => c.id === activeCardId);
    if (!activeItemRow) return;

    let targetValue: string | null = null;
    if (overId.startsWith("col:")) targetValue = overId.slice(4);
    else {
      const overItem = content.find((c) => c.id === overId);
      if (overItem) targetValue = groupValueOf(overItem, groupBy);
    }
    if (targetValue == null) return;

    const targetCol = columns.find((c) => c.value === targetValue);
    if (!targetCol) return;

    const sourceValue = groupValueOf(activeItemRow, groupBy);

    if (sourceValue === targetValue && !overId.startsWith("col:")) {
      const ids = targetCol.items.map((i) => i.id);
      const oldIndex = ids.indexOf(activeCardId);
      const newIndex = ids.indexOf(overId);
      if (oldIndex === -1 || newIndex === -1) return;
      commitOrder(targetValue, arrayMove(ids, oldIndex, newIndex));
      return;
    }

    const ids = targetCol.items.map((i) => i.id).filter((id) => id !== activeCardId);
    let insertIdx = ids.length;
    if (!overId.startsWith("col:")) {
      const overIdx = ids.indexOf(overId);
      if (overIdx !== -1) insertIdx = overIdx;
    }
    ids.splice(insertIdx, 0, activeCardId);
    commitOrder(targetValue, ids);
  };

  const submit = () => {
    if (!title.trim()) return;
    addContent({
      title: title.trim(),
      pillarId,
      platform,
      format,
      status: "idea",
      priority,
      tags: tagsText
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
      hook: hook.trim() || undefined,
      targetDate: targetDate || undefined,
      series: series.trim() || undefined,
    });
    setTitle("");
    setHook("");
    setTargetDate("");
    setPriority("medium");
    setTagsText("");
    setSeries("");
    setOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">Content Pipeline</h1>
          <p className="mt-1 text-white/50">Move ideas from spark to published.</p>
        </div>
        <div className="flex items-center gap-2">
          <button className="btn-ghost" onClick={() => setSeriesOpen(true)}>
            <Layers size={16} /> Series
          </button>
          <button className="btn-primary" onClick={() => setOpen(true)}>
            <Plus size={16} /> New Content
          </button>
        </div>
      </div>

      <motion.div className="card" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
        <div className="mb-3 flex items-center gap-2">
          <Lightbulb size={18} className="text-amber-300" />
          <h3 className="font-display text-base font-semibold text-white">Idea Backlog</h3>
          <span className="chip border-white/10 text-white/40">{ideas.length}</span>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <input
            className="input flex-1 min-w-[220px]"
            value={ideaText}
            onChange={(e) => setIdeaText(e.target.value)}
            placeholder="Capture a quick idea..."
            onKeyDown={(e) => {
              if (e.key === "Enter" && ideaText.trim()) {
                addIdea(ideaText.trim(), ideaPillar);
                setIdeaText("");
              }
            }}
          />
          <select className="input w-40" value={ideaPillar} onChange={(e) => setIdeaPillar(e.target.value)}>
            {pillars.map((p) => (
              <option key={p.id} value={p.id}>{p.icon} {p.name}</option>
            ))}
          </select>
          <button
            className="btn-primary"
            onClick={() => {
              if (!ideaText.trim()) return;
              addIdea(ideaText.trim(), ideaPillar);
              setIdeaText("");
            }}
          >
            <Plus size={16} /> Capture
          </button>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <AnimatePresence>
            {ideas.map((idea) => {
              const p = pillarById(pillars, idea.pillarId);
              return (
                <motion.div
                  key={idea.id}
                  layout
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  className="group flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] py-1.5 pl-3 pr-1.5"
                >
                  {p && <span>{p.icon}</span>}
                  <span className="text-sm text-white/80">{idea.text}</span>
                  <button
                    className="rounded-lg p-1 text-fuchsia-300/70 transition hover:bg-fuchsia-400/10 hover:text-fuchsia-300"
                    title="AI Assist — generate a video brief"
                    onClick={() => setAssistIdea(idea)}
                  >
                    <Wand2 size={14} />
                  </button>
                  <button
                    className="rounded-lg p-1 text-emerald-300/70 transition hover:bg-emerald-400/10 hover:text-emerald-300"
                    title="Promote to content"
                    onClick={() => promoteIdea(idea.id)}
                  >
                    <Sparkles size={14} />
                  </button>
                  <button
                    className="rounded-lg p-1 text-white/30 transition hover:bg-white/10 hover:text-rose-400"
                    onClick={() => removeIdea(idea.id)}
                  >
                    <Trash2 size={14} />
                  </button>
                </motion.div>
              );
            })}
          </AnimatePresence>
          {ideas.length === 0 && (
            <span className="text-sm text-white/30">No ideas yet — capture your first spark above.</span>
          )}
        </div>
      </motion.div>

      {/* Board toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/30" />
          <input
            className="input !pl-9"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search title, hook, tag, or CON-#"
          />
        </div>

        <div className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] px-2.5 py-1.5">
          <Layers size={15} className="text-white/40" />
          <span className="text-xs text-white/40">Group by</span>
          <select
            className="bg-transparent text-sm font-medium text-white outline-none [&>option]:bg-ink-900"
            value={groupBy}
            onChange={(e) => setGroupBy(e.target.value as GroupKey)}
          >
            {groupOptions.map((g) => (
              <option key={g.key} value={g.key}>{g.label}</option>
            ))}
          </select>
        </div>

        <button
          onClick={() => {
            setSelectMode((m) => !m);
            clearSelection();
          }}
          className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-medium transition ${
            selectMode
              ? "border-violet-400/40 bg-violet-500/10 text-white"
              : "border-white/10 bg-white/[0.03] text-white/70 hover:bg-white/[0.06]"
          }`}
        >
          <CheckSquare size={15} />
          {selectMode ? "Done" : "Select"}
        </button>

        <div className="relative" ref={filterRef}>
          <button
            onClick={() => setFilterOpen((o) => !o)}
            className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-medium transition ${
              filterOpen || activeCount
                ? "border-violet-400/40 bg-violet-500/10 text-white"
                : "border-white/10 bg-white/[0.03] text-white/70 hover:bg-white/[0.06]"
            }`}
          >
            <SlidersHorizontal size={15} />
            Filters
            {activeCount > 0 && (
              <span className="grid h-5 min-w-[20px] place-items-center rounded-full bg-gradient-to-r from-fuchsia-500 to-cyan-400 px-1 text-[11px] font-bold text-white">
                {activeCount}
              </span>
            )}
          </button>

          <AnimatePresence>
            {filterOpen && (
              <motion.div
                initial={{ opacity: 0, y: -8, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -8, scale: 0.98 }}
                transition={{ type: "spring", stiffness: 320, damping: 26 }}
                className="glass absolute right-0 top-full z-30 mt-2 w-[320px] rounded-2xl p-4 shadow-card"
              >
                <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-white/40">
                  Platform
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <FilterPill active={filterPlatform === ""} onClick={() => { setFilterPlatform(""); setFilterFormat(""); }} label="All" />
                  {platforms.map((p) => (
                    <FilterPill
                      key={p.id}
                      active={filterPlatform === p.id}
                      onClick={() => { setFilterPlatform(p.id); setFilterFormat(""); }}
                      label={p.name}
                      icon={p.icon}
                      color={p.color}
                    />
                  ))}
                </div>

                <div className="mb-2 mt-4 text-[11px] font-semibold uppercase tracking-wider text-white/40">
                  Content Type
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <FilterPill active={filterFormat === ""} onClick={() => setFilterFormat("")} label="Any" />
                  {filterFormatOptions.map((f) => (
                    <FilterPill key={f.id} active={filterFormat === f.id} onClick={() => setFilterFormat(f.id)} label={f.name} />
                  ))}
                </div>

                <div className="mb-2 mt-4 text-[11px] font-semibold uppercase tracking-wider text-white/40">
                  Pillar
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <FilterPill active={filterPillar === ""} onClick={() => setFilterPillar("")} label="All" />
                  {pillars.map((p) => (
                    <FilterPill
                      key={p.id}
                      active={filterPillar === p.id}
                      onClick={() => setFilterPillar(p.id)}
                      label={p.name}
                      icon={p.icon}
                      color={p.color}
                    />
                  ))}
                </div>

                <div className="mb-2 mt-4 text-[11px] font-semibold uppercase tracking-wider text-white/40">
                  Priority
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <FilterPill active={filterPriority === ""} onClick={() => setFilterPriority("")} label="Any" />
                  {PRIORITIES.map((p) => (
                    <FilterPill
                      key={p}
                      active={filterPriority === p}
                      onClick={() => setFilterPriority(p)}
                      label={priorityMeta[p].label}
                      color={priorityMeta[p].color}
                    />
                  ))}
                </div>

                {trips.length > 0 && (
                  <>
                    <div className="mb-2 mt-4 text-[11px] font-semibold uppercase tracking-wider text-white/40">
                      Trip
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <FilterPill active={filterTrip === ""} onClick={() => setFilterTrip("")} label="Any" />
                      <FilterPill
                        active={filterTrip === "any"}
                        onClick={() => setFilterTrip("any")}
                        label="🎬 Trip videos"
                        color="#38bdf8"
                      />
                      {/* Pick a specific trip; completed/abandoned trips are hidden. */}
                      <select
                        className="input w-auto py-1.5 text-xs"
                        value={filterTrip !== "" && filterTrip !== "any" ? filterTrip : ""}
                        onChange={(e) => setFilterTrip(e.target.value || "any")}
                      >
                        <option value="">Specific trip…</option>
                        {trips
                          .filter((t) => t.status !== "completed" && t.status !== "abandoned")
                          .map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.emoji || "✈️"} {t.title}
                            </option>
                          ))}
                      </select>
                    </div>
                  </>
                )}

                <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3">
                  <button
                    className="text-xs text-white/40 transition hover:text-rose-300 disabled:opacity-40"
                    disabled={!filtersActive}
                    onClick={() => { setFilterPlatform(""); setFilterFormat(""); setFilterPillar(""); setFilterPriority(""); setFilterTrip(""); }}
                  >
                    Clear all
                  </button>
                  <button className="btn-primary !py-1.5 !text-xs" onClick={() => setFilterOpen(false)}>
                    <Check size={14} /> Done
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <span className="text-xs tabular-nums text-white/40">
          {filteredContent.length} of {content.length}
        </span>
      </div>

      {/* Active filter chips */}
      {(selectedPlatformObj || filterFormat || selectedPillarObj || filterPriority || filterTrip) && (
        <div className="flex flex-wrap items-center gap-2">
          <AnimatePresence>
            {selectedPlatformObj && (
              <ActiveChip
                key="pf"
                label={`${selectedPlatformObj.icon} ${selectedPlatformObj.name}`}
                color={selectedPlatformObj.color}
                onRemove={() => { setFilterPlatform(""); setFilterFormat(""); }}
              />
            )}
            {filterFormat && (
              <ActiveChip
                key="fmt"
                label={formatName(platforms, filterPlatform, filterFormat) || filterFormat}
                onRemove={() => setFilterFormat("")}
              />
            )}
            {selectedPillarObj && (
              <ActiveChip
                key="pl"
                label={`${selectedPillarObj.icon} ${selectedPillarObj.name}`}
                color={selectedPillarObj.color}
                onRemove={() => setFilterPillar("")}
              />
            )}
            {filterPriority && (
              <ActiveChip
                key="pr"
                label={priorityMeta[filterPriority as ContentPriority].label}
                color={priorityMeta[filterPriority as ContentPriority].color}
                onRemove={() => setFilterPriority("")}
              />
            )}
            {filterTrip && (
              <ActiveChip
                key="trip"
                label={
                  filterTrip === "any"
                    ? "🎬 Trip videos"
                    : `${trips.find((t) => t.id === filterTrip)?.emoji || "✈️"} ${
                        trips.find((t) => t.id === filterTrip)?.title || "Trip"
                      }`
                }
                color={
                  filterTrip === "any"
                    ? "#38bdf8"
                    : trips.find((t) => t.id === filterTrip)?.color
                }
                onRemove={() => setFilterTrip("")}
              />
            )}
          </AnimatePresence>
        </div>
      )}

      {/* Board */}
      {selectMode ? (
        <SelectBoard
          columns={columns}
          pillars={pillars}
          platforms={platforms}
          selected={selected}
          onToggle={toggleSelect}
        />
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCorners}
          onDragStart={onDragStart}
          onDragEnd={onDragEnd}
          onDragCancel={() => setActiveId(null)}
        >
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {columns.map((col) => (
              <Column
                key={col.value}
                col={col}
                items={col.items}
                pillars={pillars}
                platforms={platforms}
                onOpen={setDetailId}
                onDelete={(id) => {
                  if (confirm("Delete this content item?")) removeContent(id);
                }}
                onFlip={(id, p) => setContentPriority(id, nextPriority(p))}
                onAdvance={(id, s) => setContentStatus(id, nextStatus(s))}
              />
            ))}
          </div>

          <DragOverlay>
            {activeItem ? (
              <CardBody
                item={activeItem}
                pillars={pillars}
                platforms={platforms}
                dragging
              />
            ) : null}
          </DragOverlay>
        </DndContext>
      )}

      {/* Bulk action bar */}
      {selectMode && selected.size > 0 && (
        <div className="sticky bottom-4 z-30 mx-auto flex max-w-3xl flex-wrap items-center gap-2 rounded-2xl border border-white/15 bg-ink-900/95 p-3 shadow-card backdrop-blur">
          <span className="px-1 text-sm font-semibold text-white">{selected.size} selected</span>
          <select
            className="input !w-auto !py-1.5 !text-xs"
            value=""
            onChange={(e) => {
              const v = e.target.value as ContentStatus;
              if (!v) return;
              selected.forEach((id) => setContentStatus(id, v));
            }}
          >
            <option value="">Set stage…</option>
            {statuses.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
          <div className="w-44">
            <SeriesSelect
              value={undefined}
              onChange={(v) => selected.forEach((id) => updateContent(id, { series: v }))}
            />
          </div>
          <input
            type="date"
            className="input !w-auto !py-1.5 !text-xs"
            onChange={(e) =>
              selected.forEach((id) => updateContent(id, { targetDate: e.target.value || undefined }))
            }
            title="Set target date for selected"
          />
          <button
            className="btn-ghost border-rose-500/30 text-rose-300 hover:bg-rose-500/10 !py-1.5 !text-xs"
            onClick={() => {
              if (confirm(`Delete ${selected.size} selected item(s)?`)) {
                selected.forEach((id) => removeContent(id));
                clearSelection();
              }
            }}
          >
            <Trash2 size={14} /> Delete
          </button>
          <button className="btn-ghost !py-1.5 !text-xs" onClick={clearSelection}>
            Clear
          </button>
        </div>
      )}

      <Modal
        open={open}
        title="New Content Item"
        onClose={() => setOpen(false)}
        footer={
          <>
            <button className="btn-ghost" onClick={() => setOpen(false)}>Cancel</button>
            <button className="btn-primary" onClick={submit}>Add to Pipeline</button>
          </>
        }
      >
        <div>
          <label className="label">Title</label>
          <input
            className="input"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Full Leg Day in Tokyo"
            autoFocus
          />
        </div>
        <div>
          <label className="label">Hook</label>
          <input
            className="input"
            value={hook}
            onChange={(e) => setHook(e.target.value)}
            placeholder="The scroll-stopping first line"
          />
        </div>
        <div>
          <label className="label">Priority</label>
          <div className="flex gap-1.5">
            {PRIORITIES.map((p) => {
              const pm = priorityMeta[p];
              const Icon = pm.Icon;
              const active = priority === p;
              return (
                <button
                  key={p}
                  onClick={() => setPriority(p)}
                  className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-sm font-medium transition"
                  style={
                    active
                      ? { borderColor: `${pm.color}66`, background: `${pm.color}22`, color: pm.color }
                      : { borderColor: "rgba(255,255,255,0.08)", color: "rgba(255,255,255,0.55)" }
                  }
                >
                  <Icon size={15} /> {pm.label}
                </button>
              );
            })}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Pillar</label>
            <select className="input" value={pillarId} onChange={(e) => setPillarId(e.target.value)}>
              {pillars.map((p) => (
                <option key={p.id} value={p.id}>{p.icon} {p.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Platform</label>
            <select
              className="input"
              value={platform}
              onChange={(e) => {
                setPlatform(e.target.value);
                setFormat(firstFormatId(platforms, e.target.value));
              }}
            >
              {platforms.map((p) => (
                <option key={p.id} value={p.id}>{p.icon} {p.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Format</label>
            <select className="input" value={format} onChange={(e) => setFormat(e.target.value)}>
              {(activePlatform?.formats ?? []).map((f) => (
                <option key={f.id} value={f.id}>{f.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Target Date</label>
            <input
              type="date"
              className="input"
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
            />
          </div>
        </div>
        <div>
          <label className="label">Series (optional)</label>
          <SeriesSelect value={series || undefined} onChange={(v) => setSeries(v || "")} />
        </div>
        <div>
          <label className="label">Tags</label>
          <input
            className="input"
            value={tagsText}
            onChange={(e) => setTagsText(e.target.value)}
            placeholder="Comma separated, e.g. evergreen"
          />
        </div>
      </Modal>

      <SeriesModal
        open={seriesOpen}
        hidden={!!detailId}
        onClose={() => setSeriesOpen(false)}
        onOpenVideo={(id) => setDetailId(id)}
      />

      <ContentDetailModal itemId={detailId} onClose={() => setDetailId(null)} />

      <AIAssistModal
        open={!!assistIdea}
        onClose={() => setAssistIdea(null)}
        title={assistIdea?.text || ""}
        pillar={pillarById(pillars, assistIdea?.pillarId)?.name}
      />
    </div>
  );
}

function Column({
  col,
  items,
  pillars,
  platforms,
  onOpen,
  onDelete,
  onFlip,
  onAdvance,
}: {
  col: ColumnDef;
  items: ContentItem[];
  pillars: Pillar[];
  platforms: PlatformDef[];
  onOpen: (id: string) => void;
  onDelete: (id: string) => void;
  onFlip: (id: string, current: ContentPriority) => void;
  onAdvance: (id: string, current: ContentStatus) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `col:${col.value}` });
  return (
    <div
      className={`rounded-2xl border p-4 transition ${
        isOver ? "border-violet-400/40 bg-violet-500/[0.06]" : "border-white/10 bg-white/[0.02]"
      }`}
    >
      <div className="mb-3 flex items-center justify-between">
        <h3 className="flex items-center gap-1.5 font-display text-sm font-semibold uppercase tracking-wider text-white/60">
          {col.icon && <span>{col.icon}</span>}
          {col.color && !col.icon && (
            <span className="h-2 w-2 rounded-full" style={{ background: col.color }} />
          )}
          {col.label}
        </h3>
        <span className="chip border-white/10 text-white/50">{items.length}</span>
      </div>
      <SortableContext items={items.map((i) => i.id)} strategy={verticalListSortingStrategy}>
        <div ref={setNodeRef} className="min-h-[64px] space-y-3">
          {items.map((c) => (
            <SortableCard
              key={c.id}
              item={c}
              pillars={pillars}
              platforms={platforms}
              onOpen={onOpen}
              onDelete={onDelete}
              onFlip={onFlip}
              onAdvance={onAdvance}
            />
          ))}
          {items.length === 0 && (
            <div className="rounded-xl border border-dashed border-white/10 p-4 text-center text-xs text-white/30">
              Drop here
            </div>
          )}
        </div>
      </SortableContext>
    </div>
  );
}

function SortableCard({
  item,
  pillars,
  platforms,
  onOpen,
  onDelete,
  onFlip,
  onAdvance,
}: {
  item: ContentItem;
  pillars: Pillar[];
  platforms: PlatformDef[];
  onOpen: (id: string) => void;
  onDelete: (id: string) => void;
  onFlip: (id: string, current: ContentPriority) => void;
  onAdvance: (id: string, current: ContentStatus) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: item.id,
  });
  const style = {
    transform: CSS.Translate.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
  };
  return (
    <div ref={setNodeRef} style={style} {...attributes} {...listeners}>
      <CardBody
        item={item}
        pillars={pillars}
        platforms={platforms}
        onOpen={onOpen}
        onDelete={onDelete}
        onFlip={onFlip}
        onAdvance={onAdvance}
      />
    </div>
  );
}

function CardBody({
  item,
  pillars,
  platforms,
  onOpen,
  onDelete,
  onFlip,
  onAdvance,
  dragging = false,
}: {
  item: ContentItem;
  pillars: Pillar[];
  platforms: PlatformDef[];
  onOpen?: (id: string) => void;
  onDelete?: (id: string) => void;
  onFlip?: (id: string, current: ContentPriority) => void;
  onAdvance?: (id: string, current: ContentStatus) => void;
  dragging?: boolean;
}) {
  const priority = item.priority ?? "medium";
  const pm = priorityMeta[priority];
  const PIcon = pm.Icon;
  const noteCount = Object.values(item.phaseNotes || {}).filter(
    (v) => String(v || "").trim().length > 0
  ).length;
  const studio = studioCompleteness(item);
  return (
    <div
      onClick={onOpen ? () => onOpen(item.id) : undefined}
      className={`glass rounded-xl p-3 ${dragging ? "rotate-2 shadow-card ring-1 ring-white/20" : "glass-hover cursor-pointer"}`}
    >
      <div className="mb-2 flex items-start justify-between gap-2">
        <span className="text-sm font-semibold text-white">{item.title}</span>
        {onDelete && (
          <button
            className="text-white/30 transition hover:text-rose-400"
            onClick={(e) => { e.stopPropagation(); onDelete(item.id); }}
          >
            <Trash2 size={15} />
          </button>
        )}
      </div>

      {item.tags && item.tags.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-1">
          {item.tags.map((t) => (
            <span key={t} className="chip border-white/10 bg-white/[0.04] text-[10px] text-white/55">
              {t}
            </span>
          ))}
        </div>
      )}

      <div className="mb-2 flex flex-wrap gap-1.5">
        <PillarBadge pillar={pillarById(pillars, item.pillarId)} />
        <span className="chip border-white/10 text-white/50">
          {platformIcon(platforms, item.platform)} {platformName(platforms, item.platform)} · {formatName(platforms, item.platform, item.format)}
        </span>
      </div>

      {item.hook && <p className="mb-2 text-xs italic text-white/45">“{item.hook}”</p>}
      <div className="mb-2">
        <div className="mb-1 flex items-center justify-between text-[10px] text-white/45">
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

      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold tracking-wide text-white/40">
            {platformIcon(platforms, item.platform)} CON-{item.number ?? "?"}
          </span>
          {item.targetDate && (
            <span className="text-[11px] text-white/40">📅 {item.targetDate}</span>
          )}
          {noteCount > 0 && <span className="text-[11px] text-white/40">📝 {noteCount}</span>}
        </div>
        <div className="flex items-center gap-1.5">
          {onAdvance && item.status !== "posted" && (
            <button
              onClick={(e) => { e.stopPropagation(); onAdvance(item.id, item.status); }}
              onPointerDown={(e) => e.stopPropagation()}
              title="Advance to next stage"
              className="inline-flex items-center gap-1 rounded-lg bg-white/5 px-2 py-1 text-[11px] font-medium text-white/70 transition hover:bg-white/10"
            >
              Advance <ArrowRight size={12} />
            </button>
          )}
          <button
            onClick={(e) => { e.stopPropagation(); onFlip?.(item.id, priority); }}
            onPointerDown={(e) => e.stopPropagation()}
            title={`Priority: ${pm.label} — click to change`}
            className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide transition hover:brightness-125"
            style={{ background: `${pm.color}22`, color: pm.color }}
          >
            <PIcon size={12} /> {pm.label}
          </button>
        </div>
      </div>
    </div>
  );
}

function SelectBoard({
  columns,
  platforms,
  selected,
  onToggle,
}: {
  columns: { value: string; label: string; icon?: string; color?: string; items: ContentItem[] }[];
  pillars: Pillar[];
  platforms: PlatformDef[];
  selected: Set<string>;
  onToggle: (id: string) => void;
}) {
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {columns.map((col) => (
        <div key={col.value} className="rounded-2xl border border-white/10 bg-white/[0.02] p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="flex items-center gap-1.5 font-display text-sm font-semibold uppercase tracking-wider text-white/60">
              {col.icon && <span>{col.icon}</span>}
              {col.color && !col.icon && (
                <span className="h-2 w-2 rounded-full" style={{ background: col.color }} />
              )}
              {col.label}
            </h3>
            <span className="chip border-white/10 text-white/50">{col.items.length}</span>
          </div>
          <div className="space-y-2">
            {col.items.map((c) => {
              const on = selected.has(c.id);
              return (
                <button
                  key={c.id}
                  onClick={() => onToggle(c.id)}
                  className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left transition ${
                    on
                      ? "border-violet-400/60 bg-violet-500/10"
                      : "border-white/10 bg-white/[0.03] hover:border-white/25"
                  }`}
                >
                  {on ? (
                    <CheckSquare size={18} className="shrink-0 text-violet-300" />
                  ) : (
                    <Square size={18} className="shrink-0 text-white/30" />
                  )}
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-white">{c.title}</div>
                    <div className="truncate text-xs text-white/45">
                      {platformName(platforms, c.platform)} ·{" "}
                      {formatName(platforms, c.platform, c.format)}
                      {c.series ? ` · ${c.series}` : ""}
                    </div>
                  </div>
                </button>
              );
            })}
            {col.items.length === 0 && (
              <div className="rounded-xl border border-dashed border-white/10 p-3 text-center text-xs text-white/30">
                Empty
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

function FilterPill({
  active,
  onClick,
  label,
  icon,
  color,
  compact = false,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  icon?: string;
  color?: string;
  compact?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      title={label}
      className={`inline-flex items-center gap-1 rounded-full border text-xs font-medium transition active:scale-95 ${
        compact ? "px-2 py-1 text-[13px] leading-none" : "px-2.5 py-1"
      } ${
        active
          ? "border-transparent text-white"
          : "border-white/[0.08] bg-white/[0.03] text-white/55 hover:border-white/20 hover:text-white"
      }`}
      style={
        active
          ? {
              background: color
                ? `linear-gradient(135deg, ${color}cc, ${color}55)`
                : "linear-gradient(135deg, #a855f7, #22d3ee)",
              boxShadow: color ? `0 0 14px ${color}33` : "0 0 14px rgba(168,85,247,0.25)",
            }
          : undefined
      }
    >
      {icon && <span>{icon}</span>}
      {!compact && label}
    </button>
  );
}

function ActiveChip({
  label,
  color,
  onRemove,
}: {
  label: string;
  color?: string;
  onRemove: () => void;
}) {
  return (
    <motion.span
      layout
      initial={{ opacity: 0, scale: 0.8 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.8 }}
      className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium text-white"
      style={{
        borderColor: `${color || "#a855f7"}55`,
        background: `${color || "#a855f7"}18`,
      }}
    >
      {label}
      <button className="text-white/50 transition hover:text-white" onClick={onRemove}>
        <X size={12} />
      </button>
    </motion.span>
  );
}
