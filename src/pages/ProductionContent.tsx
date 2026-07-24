import { useMemo, useState } from "react";
import { Plus, ChevronsUp, Equal, ChevronDown, Clapperboard } from "lucide-react";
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
import { useStore } from "../store/useStore";
import { platformIcon, platformName, firstFormatId, studioCompleteness } from "../lib";
import type { ContentStatus, ContentPriority, ContentItem, Production, PlatformDef } from "../types";

const STATUSES: { id: ContentStatus; label: string }[] = [
  { id: "idea", label: "Idea" },
  { id: "scripting", label: "Scripting" },
  { id: "filming", label: "Filming" },
  { id: "editing", label: "Editing" },
  { id: "scheduled", label: "Scheduled" },
  { id: "posted", label: "Posted" },
];

const PRIORITIES: ContentPriority[] = ["high", "medium", "low"];
const priorityMeta: Record<ContentPriority, { label: string; color: string; Icon: typeof ChevronsUp }> = {
  high: { label: "High", color: "#f43f5e", Icon: ChevronsUp },
  medium: { label: "Medium", color: "#fbbf24", Icon: Equal },
  low: { label: "Low", color: "#38bdf8", Icon: ChevronDown },
};

export default function ProductionContent() {
  const productions = useStore((s) => s.productions);
  const platforms = useStore((s) => s.platforms);
  const items = useStore((s) => s.productionContent);
  const addProdContent = useStore((s) => s.addProdContent);
  const applyProdBoard = useStore((s) => s.applyProdBoard);

  const projects = productions.filter((p) => !p.isConcept);
  const [projectFilter, setProjectFilter] = useState<string>("");
  const [addOpen, setAddOpen] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  const filtered = useMemo(
    () => items.filter((c) => !projectFilter || c.productionId === projectFilter),
    [items, projectFilter]
  );

  const columns = useMemo(
    () =>
      STATUSES.map((st) => ({
        ...st,
        items: filtered
          .filter((c) => c.status === st.id)
          .sort((a, b) => (a.boardOrder ?? 0) - (b.boardOrder ?? 0)),
      })),
    [filtered]
  );

  const projName = (id?: string) => productions.find((p) => p.id === id)?.title;

  const onDragEnd = (e: DragEndEvent) => {
    setActiveId(null);
    const { active, over } = e;
    if (!over) return;
    const activeCardId = String(active.id);
    const overId = String(over.id);
    if (activeCardId === overId) return;

    const activeItem = items.find((c) => c.id === activeCardId);
    if (!activeItem) return;

    let targetStatus: ContentStatus | null = null;
    if (overId.startsWith("col:")) targetStatus = overId.slice(4) as ContentStatus;
    else {
      const overItem = items.find((c) => c.id === overId);
      if (overItem) targetStatus = overItem.status;
    }
    if (!targetStatus) return;

    const targetCol = columns.find((c) => c.id === targetStatus);
    if (!targetCol) return;

    if (activeItem.status === targetStatus && !overId.startsWith("col:")) {
      const ids = targetCol.items.map((i) => i.id);
      const oldIndex = ids.indexOf(activeCardId);
      const newIndex = ids.indexOf(overId);
      if (oldIndex === -1 || newIndex === -1) return;
      applyProdBoard(targetStatus, arrayMove(ids, oldIndex, newIndex));
      return;
    }

    const ids = targetCol.items.map((i) => i.id).filter((id) => id !== activeCardId);
    let insertIdx = ids.length;
    if (!overId.startsWith("col:")) {
      const overIdx = ids.indexOf(overId);
      if (overIdx !== -1) insertIdx = overIdx;
    }
    ids.splice(insertIdx, 0, activeCardId);
    applyProdBoard(targetStatus, ids);
  };

  const activeItem = activeId ? items.find((c) => c.id === activeId) || null : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-white md:text-3xl">
            Production Content
          </h1>
          <p className="mt-1 text-sm text-white/50">
            A full content pipeline for your productions — same studio tools as
            Creator, on separate data, filtered by project.
          </p>
        </div>
        <div className="flex items-center gap-2">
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
          <button className="btn-primary" onClick={() => setAddOpen(true)}>
            <Plus size={16} /> New item
          </button>
        </div>
      </div>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={(e: DragStartEvent) => setActiveId(String(e.active.id))}
        onDragEnd={onDragEnd}
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {columns.map((col) => (
            <BoardColumn key={col.id} id={col.id} label={col.label} count={col.items.length}>
              <SortableContext
                items={col.items.map((i) => i.id)}
                strategy={verticalListSortingStrategy}
              >
                {col.items.map((c) => (
                  <Card
                    key={c.id}
                    item={c}
                    platforms={platforms}
                    projectName={projName(c.productionId)}
                    onOpen={() => setDetailId(c.id)}
                  />
                ))}
              </SortableContext>
            </BoardColumn>
          ))}
        </div>
        <DragOverlay>
          {activeItem ? (
            <CardShell item={activeItem} platforms={platforms} projectName={projName(activeItem.productionId)} dragging />
          ) : null}
        </DragOverlay>
      </DndContext>

      <AddModal
        open={addOpen}
        projects={projects}
        platforms={platforms}
        defaultProjectId={projectFilter}
        onClose={() => setAddOpen(false)}
        onCreate={(payload) => {
          const id = addProdContent(payload);
          setAddOpen(false);
          setDetailId(id); // open the full editor right away
        }}
      />

      {/* The full Creator-grade editor, scoped to Production's own data. */}
      <ContentDetailModal
        scope="production"
        itemId={detailId}
        onClose={() => setDetailId(null)}
      />
    </div>
  );
}

function BoardColumn({
  id,
  label,
  count,
  children,
}: {
  id: string;
  label: string;
  count: number;
  children: React.ReactNode;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `col:${id}` });
  return (
    <div
      ref={setNodeRef}
      className={`flex min-h-[120px] flex-col gap-2 rounded-2xl border p-2.5 transition ${
        isOver ? "border-violet-400/50 bg-violet-500/10" : "border-white/10 bg-white/[0.02]"
      }`}
    >
      <div className="flex items-center justify-between px-1">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-white/50">
          {label}
        </span>
        <span className="chip border-white/10 text-white/40">{count}</span>
      </div>
      {children}
    </div>
  );
}

function Card({
  item,
  platforms,
  projectName,
  onOpen,
}: {
  item: ContentItem;
  platforms: PlatformDef[];
  projectName?: string;
  onOpen: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: item.id,
  });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
  };
  return (
    <div ref={setNodeRef} style={style} {...attributes} {...listeners} onClick={onOpen}>
      <CardShell item={item} platforms={platforms} projectName={projectName} />
    </div>
  );
}

function CardShell({
  item,
  platforms,
  projectName,
  dragging,
}: {
  item: ContentItem;
  platforms: PlatformDef[];
  projectName?: string;
  dragging?: boolean;
}) {
  const pm = priorityMeta[item.priority ?? "medium"];
  const completeness = studioCompleteness(item).score;
  return (
    <div
      className={`cursor-grab rounded-xl border border-white/10 bg-ink-900/80 p-3 text-left active:cursor-grabbing ${
        dragging ? "shadow-glow" : "glass-hover"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="text-sm font-semibold leading-snug text-white">{item.title}</div>
        <pm.Icon size={14} style={{ color: pm.color }} className="shrink-0" />
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        {projectName && (
          <span className="chip border-violet-400/30 bg-violet-400/10 text-[10px] text-violet-200">
            <Clapperboard size={10} /> {projectName}
          </span>
        )}
        <span className="chip border-white/10 text-[10px] text-white/50">
          {platformIcon(platforms, item.platform)} {platformName(platforms, item.platform)}
        </span>
        {item.targetDate && <span className="text-[10px] text-white/40">{item.targetDate}</span>}
      </div>
      {completeness > 0 && (
        <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-gradient-to-r from-fuchsia-500 to-cyan-400"
            style={{ width: `${completeness}%` }}
          />
        </div>
      )}
    </div>
  );
}

function AddModal({
  open,
  projects,
  platforms,
  defaultProjectId,
  onClose,
  onCreate,
}: {
  open: boolean;
  projects: Production[];
  platforms: PlatformDef[];
  defaultProjectId: string;
  onClose: () => void;
  onCreate: (p: { title: string } & Partial<ContentItem>) => void;
}) {
  const [title, setTitle] = useState("");
  const [productionId, setProductionId] = useState(defaultProjectId);
  const [platform, setPlatform] = useState(platforms[0]?.id ?? "");
  const [format, setFormat] = useState(firstFormatId(platforms, platforms[0]?.id));
  const [priority, setPriority] = useState<ContentPriority>("medium");

  const submit = () => {
    if (!title.trim()) return;
    onCreate({
      title: title.trim(),
      productionId: productionId || undefined,
      platform,
      format,
      priority,
      status: "idea",
    });
    setTitle("");
  };

  return (
    <Modal
      open={open}
      title="New production content"
      onClose={onClose}
      footer={
        <div className="flex justify-end gap-2">
          <button className="btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button className="btn-primary" onClick={submit} disabled={!title.trim()}>
            Create &amp; open
          </button>
        </div>
      }
    >
      <div className="space-y-3">
        <div>
          <label className="label">Title</label>
          <input
            autoFocus
            className="input"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && submit()}
            placeholder="e.g. BTS teaser cut"
          />
        </div>
        <div>
          <label className="label">Project</label>
          <select className="input" value={productionId} onChange={(e) => setProductionId(e.target.value)}>
            <option value="">— No project —</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.emoji || "🎬"} {p.title}
              </option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-3">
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
                <option key={p.id} value={p.id}>
                  {p.icon} {p.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Format</label>
            <select className="input" value={format} onChange={(e) => setFormat(e.target.value)}>
              {(platforms.find((p) => p.id === platform)?.formats ?? []).map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label className="label">Priority</label>
          <div className="flex gap-2">
            {PRIORITIES.map((p) => (
              <button
                key={p}
                onClick={() => setPriority(p)}
                className={`chip ${
                  priority === p
                    ? "border-violet-400/60 bg-violet-400/15 text-white"
                    : "border-white/10 text-white/50"
                }`}
              >
                {priorityMeta[p].label}
              </button>
            ))}
          </div>
        </div>
        <p className="text-xs text-white/40">
          You'll get the full studio editor (script, shots, SEO, thumbnails,
          production plan, checklist) after creating.
        </p>
      </div>
    </Modal>
  );
}
