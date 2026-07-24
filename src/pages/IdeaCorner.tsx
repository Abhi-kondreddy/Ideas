import { useEffect, useMemo, useState, type ReactNode } from "react";
import { motion } from "framer-motion";
import {
  Plus,
  Trash2,
  Lightbulb,
  ArrowLeft,
  Sparkles,
  Target,
  Users,
  Swords,
  Grid2x2,
  Scale,
  Wallet,
  Map as MapIcon,
  CheckCircle2,
  Circle,
  StickyNote,
  Copy,
  Clapperboard,
  Film,
  ArrowUpRight,
  TrendingUp,
} from "lucide-react";
import Modal from "../components/Modal";
import StatCard from "../components/StatCard";
import { useStore } from "../store/useStore";
import { money, ideaReadiness } from "../lib";
import { buildIdeaBrief } from "../services/brief";
import type {
  IdeaProject,
  IdeaCategory,
  IdeaStage,
  TextItem,
  Persona,
  Competitor,
  Risk,
  RiskLevel,
  IdeaBudgetLine,
  IdeaMilestone,
  ValidationItem,
  IdeaLink,
} from "../types";

const rid = () => Math.random().toString(36).slice(2, 10);

const CATEGORIES: { id: IdeaCategory; label: string; emoji: string }[] = [
  { id: "business", label: "Business", emoji: "🏢" },
  { id: "product", label: "Product", emoji: "📦" },
  { id: "service", label: "Service", emoji: "🛠️" },
  { id: "channel", label: "Channel", emoji: "📺" },
  { id: "series", label: "Series", emoji: "🎞️" },
  { id: "event", label: "Event", emoji: "🎪" },
  { id: "other", label: "Other", emoji: "✨" },
];
const catMeta = (id: IdeaCategory) => CATEGORIES.find((c) => c.id === id) || CATEGORIES[0];

const STAGES: { id: IdeaStage; label: string; cls: string }[] = [
  { id: "spark", label: "Spark", cls: "border-white/20 bg-white/[0.05] text-white/60" },
  { id: "exploring", label: "Exploring", cls: "border-amber-400/40 bg-amber-400/10 text-amber-300" },
  { id: "validating", label: "Validating", cls: "border-sky-400/40 bg-sky-400/10 text-sky-300" },
  { id: "ready", label: "Ready", cls: "border-emerald-400/40 bg-emerald-400/10 text-emerald-300" },
  { id: "building", label: "Building", cls: "border-violet-400/40 bg-violet-400/10 text-violet-300" },
  { id: "shelved", label: "Shelved", cls: "border-white/10 bg-white/[0.03] text-white/40" },
];
const stageMeta = (id: IdeaStage) => STAGES.find((s) => s.id === id) || STAGES[0];

export default function IdeaCorner() {
  const ideaProjects = useStore((s) => s.ideaProjects);
  const addIdeaProject = useStore((s) => s.addIdeaProject);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);

  const detail = ideaProjects.find((p) => p.id === detailId) || null;

  const avgReadiness = useMemo(() => {
    if (!ideaProjects.length) return 0;
    return Math.round(
      ideaProjects.reduce((s, i) => s + ideaReadiness(i).score, 0) / ideaProjects.length
    );
  }, [ideaProjects]);
  const validatingCount = ideaProjects.filter(
    (i) => i.stage === "validating" || i.stage === "ready"
  ).length;

  if (detail) {
    return <IdeaDetail idea={detail} onBack={() => setDetailId(null)} />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-white md:text-3xl">
            Idea Corner
          </h1>
          <p className="mt-1 text-sm text-white/50">
            Turn raw sparks into solid, validated concepts — market, SWOT, budget,
            risks and a plan to build.
          </p>
        </div>
        <button className="btn-primary" onClick={() => setAddOpen(true)}>
          <Plus size={16} /> New idea
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Ideas" value={ideaProjects.length} icon={<Lightbulb size={18} />} accent="#fbbf24" />
        <StatCard label="Validating / ready" value={validatingCount} icon={<Target size={18} />} accent="#38bdf8" />
        <StatCard label="Avg readiness" value={`${avgReadiness}%`} icon={<TrendingUp size={18} />} accent="#34d399" />
      </div>

      {ideaProjects.length === 0 ? (
        <div className="card grid place-items-center gap-3 py-16 text-center">
          <div className="grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-br from-amber-400/30 to-orange-500/20">
            <Lightbulb size={30} className="text-white" />
          </div>
          <div className="font-display text-lg font-semibold text-white">Capture your first idea</div>
          <p className="max-w-md text-sm text-white/50">
            Give it a name, then flesh out the pitch, market, SWOT, budget and
            validation checklist. When it's solid, convert it into a Production or
            Content item.
          </p>
          <button className="btn-primary mt-2" onClick={() => setAddOpen(true)}>
            <Plus size={16} /> New idea
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {ideaProjects.map((p, i) => (
            <IdeaCard key={p.id} idea={p} delay={i * 0.04} onOpen={() => setDetailId(p.id)} />
          ))}
        </div>
      )}

      <CreateModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        onCreate={(payload) => {
          const id = addIdeaProject(payload);
          setAddOpen(false);
          setDetailId(id);
        }}
      />
    </div>
  );
}

function IdeaCard({
  idea,
  onOpen,
  delay,
}: {
  idea: IdeaProject;
  onOpen: () => void;
  delay: number;
}) {
  const cm = catMeta(idea.category);
  const sm = stageMeta(idea.stage);
  const readiness = ideaReadiness(idea).score;

  return (
    <motion.button
      onClick={onOpen}
      className="card glass-hover relative overflow-hidden text-left"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, type: "spring", stiffness: 220, damping: 24 }}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-3">
          <div className="grid h-11 w-11 place-items-center rounded-xl bg-white/[0.05] text-2xl">
            {idea.emoji || cm.emoji}
          </div>
          <div>
            <div className="font-display text-base font-bold leading-tight text-white">
              {idea.title}
            </div>
            <div className="text-[11px] uppercase tracking-wider text-white/40">
              {cm.label} · IDEA-{idea.number}
            </div>
          </div>
        </div>
        <span className={`chip ${sm.cls}`}>{sm.label}</span>
      </div>

      {idea.oneLiner && <p className="mt-3 line-clamp-2 text-sm text-white/55">{idea.oneLiner}</p>}

      <div className="mt-4">
        <div className="mb-1 flex items-center justify-between text-[11px] text-white/45">
          <span>Readiness</span>
          <span>{readiness}%</span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-gradient-to-r from-amber-400 to-emerald-400"
            style={{ width: `${readiness}%` }}
          />
        </div>
      </div>

      {(idea.linkedProductionId || (idea.linkedContentIds || []).length > 0) && (
        <div className="mt-3 flex flex-wrap gap-1.5 text-[10px]">
          {idea.linkedProductionId && (
            <span className="chip border-violet-400/40 bg-violet-400/10 text-violet-200">
              <Clapperboard size={11} /> In Production
            </span>
          )}
          {(idea.linkedContentIds || []).length > 0 && (
            <span className="chip border-cyan-400/40 bg-cyan-400/10 text-cyan-200">
              <Film size={11} /> {(idea.linkedContentIds || []).length} content
            </span>
          )}
        </div>
      )}
    </motion.button>
  );
}

function CreateModal({
  open,
  onClose,
  onCreate,
}: {
  open: boolean;
  onClose: () => void;
  onCreate: (p: { title: string } & Partial<IdeaProject>) => void;
}) {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<IdeaCategory>("business");
  const [oneLiner, setOneLiner] = useState("");
  const [currency, setCurrency] = useState("USD");

  const reset = () => {
    setTitle("");
    setCategory("business");
    setOneLiner("");
    setCurrency("USD");
  };
  const submit = () => {
    if (!title.trim()) return;
    onCreate({
      title: title.trim(),
      category,
      oneLiner: oneLiner.trim() || undefined,
      currency: currency.trim().toUpperCase() || "USD",
      emoji: catMeta(category).emoji,
    });
    reset();
  };

  return (
    <Modal
      open={open}
      title="New idea"
      onClose={() => {
        reset();
        onClose();
      }}
      footer={
        <div className="flex justify-end gap-2">
          <button className="btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button className="btn-primary" onClick={submit} disabled={!title.trim()}>
            Create
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        <div>
          <label className="label">Title</label>
          <input
            autoFocus
            className="input"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Meal-prep app for lifters"
            onKeyDown={(e) => e.key === "Enter" && submit()}
          />
        </div>
        <div>
          <label className="label">Category</label>
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((c) => (
              <button
                key={c.id}
                onClick={() => setCategory(c.id)}
                className={`chip ${
                  category === c.id
                    ? "border-amber-400/60 bg-amber-400/15 text-white"
                    : "border-white/10 text-white/60 hover:text-white"
                }`}
              >
                {c.emoji} {c.label}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr,120px]">
          <div>
            <label className="label">One-liner (optional)</label>
            <input
              className="input"
              value={oneLiner}
              onChange={(e) => setOneLiner(e.target.value)}
              placeholder="Pitch it in one sentence…"
            />
          </div>
          <div>
            <label className="label">Currency</label>
            <input
              className="input"
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              placeholder="USD"
            />
          </div>
        </div>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Detail                                                             */
/* ------------------------------------------------------------------ */

type TabId =
  | "overview"
  | "market"
  | "competition"
  | "swot"
  | "risks"
  | "budget"
  | "roadmap"
  | "validation"
  | "notes";

function IdeaDetail({ idea, onBack }: { idea: IdeaProject; onBack: () => void }) {
  const updateIdeaProject = useStore((s) => s.updateIdeaProject);
  const removeIdeaProject = useStore((s) => s.removeIdeaProject);
  const duplicateIdeaProject = useStore((s) => s.duplicateIdeaProject);
  const convertIdeaToProduction = useStore((s) => s.convertIdeaToProduction);
  const convertIdeaToContent = useStore((s) => s.convertIdeaToContent);
  const setPage = useStore((s) => s.setPage);
  const setActiveApp = useStore((s) => s.setActiveApp);
  const [tab, setTab] = useState<TabId>("overview");
  const [editOpen, setEditOpen] = useState(false);

  const update = (patch: Partial<IdeaProject>) => updateIdeaProject(idea.id, patch);
  const cm = catMeta(idea.category);
  const sm = stageMeta(idea.stage);
  const readiness = ideaReadiness(idea).score;

  const tabs: { id: TabId; label: string; icon: JSX.Element }[] = [
    { id: "overview", label: "Overview", icon: <Lightbulb size={15} /> },
    { id: "market", label: "Market", icon: <Users size={15} /> },
    { id: "competition", label: "Competition", icon: <Swords size={15} /> },
    { id: "swot", label: "SWOT", icon: <Grid2x2 size={15} /> },
    { id: "risks", label: "Advantages & Risks", icon: <Scale size={15} /> },
    { id: "budget", label: "Budget", icon: <Wallet size={15} /> },
    { id: "roadmap", label: "Roadmap", icon: <MapIcon size={15} /> },
    { id: "validation", label: "Validation", icon: <CheckCircle2 size={15} /> },
    { id: "notes", label: "Notes & Links", icon: <StickyNote size={15} /> },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button className="btn-ghost px-3" onClick={onBack} aria-label="Back">
            <ArrowLeft size={16} />
          </button>
          <div className="grid h-11 w-11 place-items-center rounded-xl bg-white/[0.05] text-2xl">
            {idea.emoji || cm.emoji}
          </div>
          <div>
            <h1 className="font-display text-xl font-bold text-white md:text-2xl">{idea.title}</h1>
            <div className="text-[11px] uppercase tracking-wider text-white/40">
              {cm.label} · IDEA-{idea.number}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            className="input w-auto py-2"
            value={idea.stage}
            onChange={(e) => update({ stage: e.target.value as IdeaStage })}
          >
            {STAGES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
          <span className={`chip hidden sm:inline-flex ${sm.cls}`}>{sm.label}</span>
          <button className="btn-ghost px-3" onClick={() => setEditOpen(true)}>
            Edit
          </button>
          <button className="btn-ghost px-3" title="Duplicate" onClick={() => duplicateIdeaProject(idea.id)}>
            <Copy size={16} />
          </button>
          <button
            className="btn-ghost px-3 text-rose-300 hover:bg-rose-500/10"
            title="Delete"
            onClick={() => {
              if (confirm(`Delete "${idea.title}"? This cannot be undone.`)) {
                removeIdeaProject(idea.id);
                onBack();
              }
            }}
          >
            <Trash2 size={16} />
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`chip ${
              tab === t.id
                ? "border-amber-400/60 bg-amber-400/15 text-white"
                : "border-white/10 text-white/55 hover:text-white"
            }`}
          >
            {t.icon} {t.label}
          </button>
        ))}
      </div>

      {tab === "overview" && (
        <OverviewTab
          idea={idea}
          update={update}
          readiness={readiness}
          onConvertProduction={() => {
            if (idea.linkedProductionId) {
              setActiveApp("production");
              return;
            }
            if (confirm("Create a Production project from this idea?")) {
              convertIdeaToProduction(idea.id);
            }
          }}
          onConvertContent={() => {
            if (confirm("Create a Content item from this idea?")) {
              const id = convertIdeaToContent(idea.id);
              if (id) {
                setPage("content");
              }
            }
          }}
        />
      )}
      {tab === "market" && <MarketTab idea={idea} update={update} />}
      {tab === "competition" && <CompetitionTab idea={idea} update={update} />}
      {tab === "swot" && <SwotTab idea={idea} update={update} />}
      {tab === "risks" && <RisksTab idea={idea} update={update} />}
      {tab === "budget" && <BudgetTab idea={idea} update={update} />}
      {tab === "roadmap" && <RoadmapTab idea={idea} update={update} />}
      {tab === "validation" && <ValidationTab idea={idea} update={update} readiness={readiness} />}
      {tab === "notes" && <NotesTab idea={idea} update={update} />}

      <EditModal
        open={editOpen}
        idea={idea}
        onClose={() => setEditOpen(false)}
        onSave={(patch) => {
          update(patch);
          setEditOpen(false);
        }}
      />
    </div>
  );
}

/* ---------------- Overview ---------------- */

function Field({
  label,
  value,
  onChange,
  placeholder,
  rows = 3,
}: {
  label: string;
  value?: string;
  onChange: (v: string) => void;
  placeholder?: string;
  rows?: number;
}) {
  return (
    <div>
      <label className="label">{label}</label>
      <textarea
        className="input"
        style={{ minHeight: rows * 22 }}
        value={value || ""}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
      />
    </div>
  );
}

function OverviewTab({
  idea,
  update,
  readiness,
  onConvertProduction,
  onConvertContent,
}: {
  idea: IdeaProject;
  update: (p: Partial<IdeaProject>) => void;
  readiness: number;
  onConvertProduction: () => void;
  onConvertContent: () => void;
}) {
  const runAI = () => {
    const brief = buildIdeaBrief({
      title: idea.title,
      category: idea.category,
      oneLiner: idea.oneLiner,
    });
    const patch: Partial<IdeaProject> = {};
    if (!idea.oneLiner?.trim()) patch.oneLiner = brief.oneLiner;
    if (!idea.problem?.trim()) patch.problem = brief.problem;
    if (!idea.solution?.trim()) patch.solution = brief.solution;
    if (!idea.uniqueValue?.trim()) patch.uniqueValue = brief.uniqueValue;
    if (!idea.targetMarket?.trim()) patch.targetMarket = brief.targetMarket;
    const swotEmpty =
      idea.swot.strengths.length +
        idea.swot.weaknesses.length +
        idea.swot.opportunities.length +
        idea.swot.threats.length ===
      0;
    if (swotEmpty) {
      const toItems = (arr: string[]) => arr.map((t) => ({ id: rid(), text: t }));
      patch.swot = {
        strengths: toItems(brief.swot.strengths),
        weaknesses: toItems(brief.swot.weaknesses),
        opportunities: toItems(brief.swot.opportunities),
        threats: toItems(brief.swot.threats),
      };
    }
    if (idea.advantages.length === 0)
      patch.advantages = brief.advantages.map((t) => ({ id: rid(), text: t }));
    if (idea.risks.length === 0)
      patch.risks = brief.risks.map((t) => ({ id: rid(), text: t }));
    if (idea.validation.length === 0)
      patch.validation = brief.validation.map((t) => ({ id: rid(), text: t, done: false }));
    update(patch);
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="card lg:col-span-2">
          <div className="mb-1 flex items-center justify-between text-sm text-white/55">
            <span>Concept readiness</span>
            <span className="font-semibold text-white">{readiness}%</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-400 to-emerald-400"
              style={{ width: `${readiness}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-white/40">
            Fill the sections and tick off validation items to raise readiness.
          </p>
        </div>
        <div className="card flex flex-col justify-between gap-3">
          <div className="text-sm font-semibold text-white">Draft with AI</div>
          <p className="text-xs text-white/45">
            Generate starter framing, SWOT, risks and a validation checklist. Only
            empty sections are filled.
          </p>
          <button className="btn-primary" onClick={runAI}>
            <Sparkles size={15} /> Draft empty sections
          </button>
        </div>
      </div>

      <div className="card space-y-4">
        <Field
          label="One-liner pitch"
          value={idea.oneLiner}
          onChange={(v) => update({ oneLiner: v })}
          placeholder="Pitch the idea in one sentence…"
          rows={2}
        />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Field label="Problem" value={idea.problem} onChange={(v) => update({ problem: v })} placeholder="What pain does this solve?" />
          <Field label="Solution" value={idea.solution} onChange={(v) => update({ solution: v })} placeholder="How does it solve that?" />
        </div>
        <Field
          label="Unique value / unfair advantage"
          value={idea.uniqueValue}
          onChange={(v) => update({ uniqueValue: v })}
          placeholder="Why is this hard to copy?"
          rows={2}
        />
        <div>
          <label className="label">Tags (comma separated)</label>
          <input
            className="input"
            value={(idea.tags || []).join(", ")}
            onChange={(e) =>
              update({
                tags: e.target.value.split(",").map((t) => t.trim()).filter(Boolean),
              })
            }
            placeholder="e.g. saas, fitness, b2c"
          />
        </div>
      </div>

      <div className="card space-y-3">
        <h3 className="font-display text-sm font-bold text-white">Graduate this idea</h3>
        <p className="text-xs text-white/45">
          When it's solid, turn it into an executable project.
        </p>
        <div className="flex flex-wrap gap-2">
          <button className="btn-ghost" onClick={onConvertProduction}>
            <Clapperboard size={15} />
            {idea.linkedProductionId ? "Open in Production" : "Convert to Production"}
            {!idea.linkedProductionId && <ArrowUpRight size={14} />}
          </button>
          <button className="btn-ghost" onClick={onConvertContent}>
            <Film size={15} /> Convert to Content <ArrowUpRight size={14} />
          </button>
        </div>
        {(idea.linkedProductionId || (idea.linkedContentIds || []).length > 0) && (
          <div className="text-xs text-white/45">
            {idea.linkedProductionId && <span>Linked to a Production project. </span>}
            {(idea.linkedContentIds || []).length > 0 && (
              <span>{(idea.linkedContentIds || []).length} content item(s) created.</span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------------- Reusable text-list editor ---------------- */

function TextListEditor({
  items,
  onChange,
  placeholder,
  accent = "#a855f7",
}: {
  items: TextItem[];
  onChange: (next: TextItem[]) => void;
  placeholder: string;
  accent?: string;
}) {
  const [text, setText] = useState("");
  const add = () => {
    if (!text.trim()) return;
    onChange([...items, { id: rid(), text: text.trim() }]);
    setText("");
  };
  return (
    <div className="space-y-2">
      {items.map((it) => (
        <div key={it.id} className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5">
          <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: accent }} />
          <input
            className="flex-1 bg-transparent text-sm text-white outline-none"
            value={it.text}
            onChange={(e) => onChange(items.map((x) => (x.id === it.id ? { ...x, text: e.target.value } : x)))}
          />
          <button className="text-rose-300/80 hover:text-rose-300" onClick={() => onChange(items.filter((x) => x.id !== it.id))}>
            <Trash2 size={13} />
          </button>
        </div>
      ))}
      <div className="flex gap-2">
        <input
          className="input py-1.5"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && add()}
          placeholder={placeholder}
        />
        <button className="btn-ghost px-3 py-1.5" onClick={add} disabled={!text.trim()}>
          <Plus size={15} />
        </button>
      </div>
    </div>
  );
}

function SectionCard({ title, icon, children }: { title: string; icon?: ReactNode; children: ReactNode }) {
  return (
    <div className="card space-y-3">
      <h3 className="flex items-center gap-2 font-display text-sm font-bold text-white">
        {icon}
        {title}
      </h3>
      {children}
    </div>
  );
}

/* ---------------- Market ---------------- */

function MarketTab({ idea, update }: { idea: IdeaProject; update: (p: Partial<IdeaProject>) => void }) {
  const patchMarket = (p: Partial<IdeaProject["market"]>) => update({ market: { ...idea.market, ...p } });
  const cur = idea.currency || "USD";

  const addPersona = () =>
    update({ personas: [...idea.personas, { id: rid(), name: "" }] });
  const patchPersona = (id: string, p: Partial<Persona>) =>
    update({ personas: idea.personas.map((x) => (x.id === id ? { ...x, ...p } : x)) });
  const removePersona = (id: string) =>
    update({ personas: idea.personas.filter((x) => x.id !== id) });

  return (
    <div className="space-y-4">
      <SectionCard title="Target market">
        <textarea
          className="input min-h-[70px]"
          value={idea.targetMarket || ""}
          onChange={(e) => update({ targetMarket: e.target.value })}
          placeholder="Who is this for? Where do they already spend time?"
        />
      </SectionCard>

      <SectionCard title="Market size" icon={<TrendingUp size={15} className="text-emerald-300" />}>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {(["tam", "sam", "som"] as const).map((k) => (
            <div key={k}>
              <label className="label">{k.toUpperCase()} ({cur})</label>
              <input
                className="input"
                type="number"
                value={idea.market[k] ?? ""}
                onChange={(e) => patchMarket({ [k]: e.target.value ? +e.target.value : undefined })}
                placeholder="0"
              />
            </div>
          ))}
        </div>
        <div className="flex flex-wrap gap-3 text-xs text-white/45">
          {idea.market.tam ? <span>TAM {money(idea.market.tam, cur)}</span> : null}
          {idea.market.sam ? <span>SAM {money(idea.market.sam, cur)}</span> : null}
          {idea.market.som ? <span>SOM {money(idea.market.som, cur)}</span> : null}
        </div>
        <div>
          <label className="label">Trends & tailwinds</label>
          <TextListEditor
            items={(idea.market.trends || []).map((t, i) => ({ id: `${i}-${t.slice(0, 6)}`, text: t }))}
            onChange={(next) => patchMarket({ trends: next.map((n) => n.text) })}
            placeholder="Add a market trend…"
            accent="#34d399"
          />
        </div>
        <div>
          <label className="label">Notes</label>
          <textarea
            className="input min-h-[60px]"
            value={idea.market.notes || ""}
            onChange={(e) => patchMarket({ notes: e.target.value })}
            placeholder="How did you size the market? Assumptions?"
          />
        </div>
      </SectionCard>

      <SectionCard title={`Personas (${idea.personas.length})`} icon={<Users size={15} className="text-fuchsia-300" />}>
        {idea.personas.map((p) => (
          <div key={p.id} className="space-y-2 rounded-xl border border-white/10 bg-white/[0.03] p-3">
            <div className="flex items-center gap-2">
              <input
                className="input flex-1 py-1.5"
                placeholder="Persona name (e.g. Busy lifter)"
                value={p.name}
                onChange={(e) => patchPersona(p.id, { name: e.target.value })}
              />
              <button className="btn-ghost px-2 py-1 text-rose-300" onClick={() => removePersona(p.id)}>
                <Trash2 size={14} />
              </button>
            </div>
            <input
              className="input py-1.5"
              placeholder="Description"
              value={p.description || ""}
              onChange={(e) => patchPersona(p.id, { description: e.target.value })}
            />
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <input
                className="input py-1.5"
                placeholder="Pain points"
                value={p.painPoints || ""}
                onChange={(e) => patchPersona(p.id, { painPoints: e.target.value })}
              />
              <input
                className="input py-1.5"
                placeholder="Where to reach them"
                value={p.whereToReach || ""}
                onChange={(e) => patchPersona(p.id, { whereToReach: e.target.value })}
              />
            </div>
          </div>
        ))}
        <button className="btn-ghost px-3 py-1.5 text-xs" onClick={addPersona}>
          <Plus size={14} /> Add persona
        </button>
      </SectionCard>
    </div>
  );
}

/* ---------------- Competition ---------------- */

function CompetitionTab({ idea, update }: { idea: IdeaProject; update: (p: Partial<IdeaProject>) => void }) {
  const add = () => update({ competitors: [...idea.competitors, { id: rid(), name: "" }] });
  const patch = (id: string, p: Partial<Competitor>) =>
    update({ competitors: idea.competitors.map((x) => (x.id === id ? { ...x, ...p } : x)) });
  const remove = (id: string) => update({ competitors: idea.competitors.filter((x) => x.id !== id) });

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <button className="btn-primary" onClick={add}>
          <Plus size={16} /> Add competitor
        </button>
      </div>
      {idea.competitors.length === 0 ? (
        <div className="card text-sm text-white/40">
          No competitors yet. List who else solves this and how you differ.
        </div>
      ) : (
        idea.competitors.map((c) => (
          <div key={c.id} className="card space-y-2">
            <div className="flex items-center gap-2">
              <input
                className="input flex-1 py-1.5 font-semibold"
                placeholder="Competitor name"
                value={c.name}
                onChange={(e) => patch(c.id, { name: e.target.value })}
              />
              <input
                className="input w-48 py-1.5"
                placeholder="URL"
                value={c.url || ""}
                onChange={(e) => patch(c.id, { url: e.target.value })}
              />
              <button className="btn-ghost px-2 py-1 text-rose-300" onClick={() => remove(c.id)}>
                <Trash2 size={14} />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <input
                className="input py-1.5"
                placeholder="Their strengths"
                value={c.strengths || ""}
                onChange={(e) => patch(c.id, { strengths: e.target.value })}
              />
              <input
                className="input py-1.5"
                placeholder="Their weaknesses (your opening)"
                value={c.weaknesses || ""}
                onChange={(e) => patch(c.id, { weaknesses: e.target.value })}
              />
            </div>
            <input
              className="input py-1.5"
              placeholder="Notes"
              value={c.notes || ""}
              onChange={(e) => patch(c.id, { notes: e.target.value })}
            />
          </div>
        ))
      )}
    </div>
  );
}

/* ---------------- SWOT ---------------- */

function SwotTab({ idea, update }: { idea: IdeaProject; update: (p: Partial<IdeaProject>) => void }) {
  const patchSwot = (key: keyof IdeaProject["swot"], next: TextItem[]) =>
    update({ swot: { ...idea.swot, [key]: next } });

  const quadrants: { key: keyof IdeaProject["swot"]; label: string; accent: string }[] = [
    { key: "strengths", label: "Strengths", accent: "#34d399" },
    { key: "weaknesses", label: "Weaknesses", accent: "#fb7185" },
    { key: "opportunities", label: "Opportunities", accent: "#38bdf8" },
    { key: "threats", label: "Threats", accent: "#fbbf24" },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      {quadrants.map((q) => (
        <div key={q.key} className="card space-y-3">
          <h3 className="flex items-center gap-2 font-display text-sm font-bold" style={{ color: q.accent }}>
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: q.accent }} />
            {q.label}
          </h3>
          <TextListEditor
            items={idea.swot[q.key]}
            onChange={(next) => patchSwot(q.key, next)}
            placeholder={`Add a ${q.label.toLowerCase().replace(/s$/, "")}…`}
            accent={q.accent}
          />
        </div>
      ))}
    </div>
  );
}

/* ---------------- Advantages & Risks ---------------- */

const RISK_LEVELS: RiskLevel[] = ["low", "med", "high"];
const riskColor: Record<RiskLevel, string> = {
  low: "#34d399",
  med: "#fbbf24",
  high: "#fb7185",
};

function RisksTab({ idea, update }: { idea: IdeaProject; update: (p: Partial<IdeaProject>) => void }) {
  const addRisk = () => update({ risks: [...idea.risks, { id: rid(), text: "", severity: "med", likelihood: "med" }] });
  const patchRisk = (id: string, p: Partial<Risk>) =>
    update({ risks: idea.risks.map((x) => (x.id === id ? { ...x, ...p } : x)) });
  const removeRisk = (id: string) => update({ risks: idea.risks.filter((x) => x.id !== id) });

  return (
    <div className="space-y-4">
      <SectionCard title="Advantages" icon={<Scale size={15} className="text-emerald-300" />}>
        <TextListEditor
          items={idea.advantages}
          onChange={(next) => update({ advantages: next })}
          placeholder="Add an advantage / moat…"
          accent="#34d399"
        />
      </SectionCard>

      <SectionCard title={`Hurdles & risks (${idea.risks.length})`}>
        {idea.risks.map((r) => (
          <div key={r.id} className="space-y-2 rounded-xl border border-white/10 bg-white/[0.03] p-3">
            <div className="flex items-center gap-2">
              <input
                className="input flex-1 py-1.5"
                placeholder="Describe the risk / hurdle"
                value={r.text}
                onChange={(e) => patchRisk(r.id, { text: e.target.value })}
              />
              <button className="btn-ghost px-2 py-1 text-rose-300" onClick={() => removeRisk(r.id)}>
                <Trash2 size={14} />
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <LevelPicker label="Severity" value={r.severity} onChange={(v) => patchRisk(r.id, { severity: v })} />
              <LevelPicker label="Likelihood" value={r.likelihood} onChange={(v) => patchRisk(r.id, { likelihood: v })} />
            </div>
            <input
              className="input py-1.5"
              placeholder="Mitigation plan"
              value={r.mitigation || ""}
              onChange={(e) => patchRisk(r.id, { mitigation: e.target.value })}
            />
          </div>
        ))}
        <button className="btn-ghost px-3 py-1.5 text-xs" onClick={addRisk}>
          <Plus size={14} /> Add risk
        </button>
      </SectionCard>
    </div>
  );
}

function LevelPicker({
  label,
  value,
  onChange,
}: {
  label: string;
  value?: RiskLevel;
  onChange: (v: RiskLevel) => void;
}) {
  return (
    <div className="flex items-center gap-1.5">
      <span className="text-[11px] text-white/40">{label}:</span>
      {RISK_LEVELS.map((lv) => (
        <button
          key={lv}
          onClick={() => onChange(lv)}
          className="rounded-full border px-2 py-0.5 text-[11px] font-medium capitalize transition"
          style={
            value === lv
              ? { borderColor: `${riskColor[lv]}88`, background: `${riskColor[lv]}22`, color: riskColor[lv] }
              : { borderColor: "rgba(255,255,255,0.1)", color: "rgba(255,255,255,0.45)" }
          }
        >
          {lv}
        </button>
      ))}
    </div>
  );
}

/* ---------------- Budget & Financials ---------------- */

function BudgetTab({ idea, update }: { idea: IdeaProject; update: (p: Partial<IdeaProject>) => void }) {
  const cur = idea.currency || "USD";
  const [cat, setCat] = useState("");
  const [amt, setAmt] = useState("");
  const total = idea.budgetLines.reduce((s, l) => s + (l.amount || 0), 0);
  const patchFin = (p: Partial<IdeaProject["financials"]>) =>
    update({ financials: { ...idea.financials, ...p } });
  const net =
    (idea.financials.projectedMonthlyRevenue || 0) - (idea.financials.projectedMonthlyCost || 0);

  const add = () => {
    if (!cat.trim()) return;
    const line: IdeaBudgetLine = { id: rid(), category: cat.trim(), amount: amt ? +amt : 0 };
    update({ budgetLines: [...idea.budgetLines, line] });
    setCat("");
    setAmt("");
  };
  const patchLine = (id: string, p: Partial<IdeaBudgetLine>) =>
    update({ budgetLines: idea.budgetLines.map((l) => (l.id === id ? { ...l, ...p } : l)) });
  const remove = (id: string) => update({ budgetLines: idea.budgetLines.filter((l) => l.id !== id) });

  return (
    <div className="space-y-4">
      <SectionCard title="Estimated startup budget" icon={<Wallet size={15} className="text-emerald-300" />}>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr,140px,auto]">
          <input className="input" placeholder="Category (e.g. Development)" value={cat} onChange={(e) => setCat(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} />
          <input className="input" type="number" placeholder="Amount" value={amt} onChange={(e) => setAmt(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} />
          <button className="btn-primary" onClick={add} disabled={!cat.trim()}>
            <Plus size={16} /> Add
          </button>
        </div>
        {idea.budgetLines.length > 0 && (
          <div className="space-y-2">
            {idea.budgetLines.map((l) => (
              <div key={l.id} className="grid grid-cols-[1fr,120px,auto] items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2">
                <input className="bg-transparent text-sm font-medium text-white outline-none" value={l.category} onChange={(e) => patchLine(l.id, { category: e.target.value })} />
                <input className="input py-1.5 text-right" type="number" value={l.amount} onChange={(e) => patchLine(l.id, { amount: e.target.value ? +e.target.value : 0 })} />
                <button className="btn-ghost px-2 py-1 text-rose-300" onClick={() => remove(l.id)}>
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
            <div className="flex justify-between border-t border-white/10 pt-2 text-sm">
              <span className="text-white/55">Total startup cost</span>
              <span className="font-semibold text-white">{money(total, cur)}</span>
            </div>
          </div>
        )}
      </SectionCard>

      <SectionCard title="Revenue model & simple financials">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="label">Revenue model</label>
            <input className="input" placeholder="e.g. Subscription, ads, one-off" value={idea.financials.revenueModel || ""} onChange={(e) => patchFin({ revenueModel: e.target.value })} />
          </div>
          <div>
            <label className="label">Pricing</label>
            <input className="input" placeholder="e.g. $9/mo" value={idea.financials.pricing || ""} onChange={(e) => patchFin({ pricing: e.target.value })} />
          </div>
          <div>
            <label className="label">Projected monthly revenue ({cur})</label>
            <input className="input" type="number" value={idea.financials.projectedMonthlyRevenue ?? ""} onChange={(e) => patchFin({ projectedMonthlyRevenue: e.target.value ? +e.target.value : undefined })} />
          </div>
          <div>
            <label className="label">Projected monthly cost ({cur})</label>
            <input className="input" type="number" value={idea.financials.projectedMonthlyCost ?? ""} onChange={(e) => patchFin({ projectedMonthlyCost: e.target.value ? +e.target.value : undefined })} />
          </div>
        </div>
        <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-sm">
          <span className="text-white/55">Projected monthly net</span>
          <span className={`font-semibold ${net >= 0 ? "text-emerald-300" : "text-rose-300"}`}>{money(net, cur)}</span>
        </div>
        <textarea className="input min-h-[60px]" placeholder="Financial notes / assumptions" value={idea.financials.notes || ""} onChange={(e) => patchFin({ notes: e.target.value })} />
      </SectionCard>
    </div>
  );
}

/* ---------------- Roadmap ---------------- */

function RoadmapTab({ idea, update }: { idea: IdeaProject; update: (p: Partial<IdeaProject>) => void }) {
  const addMilestone = () => update({ milestones: [...idea.milestones, { id: rid(), title: "" }] });
  const patchMs = (id: string, p: Partial<IdeaMilestone>) =>
    update({ milestones: idea.milestones.map((m) => (m.id === id ? { ...m, ...p } : m)) });
  const removeMs = (id: string) => update({ milestones: idea.milestones.filter((m) => m.id !== id) });

  const addTask = () => update({ tasks: [...idea.tasks, { id: rid(), text: "" }] });
  const patchTask = (id: string, p: Partial<IdeaProject["tasks"][number]>) =>
    update({ tasks: idea.tasks.map((t) => (t.id === id ? { ...t, ...p } : t)) });
  const removeTask = (id: string) => update({ tasks: idea.tasks.filter((t) => t.id !== id) });

  return (
    <div className="space-y-4">
      <SectionCard title={`Milestones (${idea.milestones.length})`} icon={<MapIcon size={15} className="text-sky-300" />}>
        {idea.milestones.map((m) => (
          <div key={m.id} className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2">
            <button onClick={() => patchMs(m.id, { done: !m.done })}>
              {m.done ? <CheckCircle2 size={18} className="text-emerald-400" /> : <Circle size={18} className="text-white/30" />}
            </button>
            <input className="flex-1 bg-transparent text-sm text-white outline-none" placeholder="Milestone" value={m.title} onChange={(e) => patchMs(m.id, { title: e.target.value })} />
            <input className="input w-40 py-1.5 [color-scheme:dark]" type="date" value={m.due || ""} onChange={(e) => patchMs(m.id, { due: e.target.value })} />
            <button className="btn-ghost px-2 py-1 text-rose-300" onClick={() => removeMs(m.id)}>
              <Trash2 size={14} />
            </button>
          </div>
        ))}
        <button className="btn-ghost px-3 py-1.5 text-xs" onClick={addMilestone}>
          <Plus size={14} /> Add milestone
        </button>
      </SectionCard>

      <SectionCard title={`Tasks (${idea.tasks.length})`}>
        {idea.tasks.map((t) => (
          <div key={t.id} className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2">
            <button onClick={() => patchTask(t.id, { done: !t.done })}>
              {t.done ? <CheckCircle2 size={18} className="text-emerald-400" /> : <Circle size={18} className="text-white/30" />}
            </button>
            <input className={`flex-1 bg-transparent text-sm outline-none ${t.done ? "text-white/40 line-through" : "text-white"}`} placeholder="Task" value={t.text} onChange={(e) => patchTask(t.id, { text: e.target.value })} />
            <button className="btn-ghost px-2 py-1 text-rose-300" onClick={() => removeTask(t.id)}>
              <Trash2 size={14} />
            </button>
          </div>
        ))}
        <button className="btn-ghost px-3 py-1.5 text-xs" onClick={addTask}>
          <Plus size={14} /> Add task
        </button>
      </SectionCard>
    </div>
  );
}

/* ---------------- Validation ---------------- */

const DEFAULT_VALIDATION = [
  "Write the problem statement in one sentence",
  "Talk to 5 people in the target audience",
  "Confirm they currently pay / spend time to solve this",
  "Define the smallest testable version (MVP)",
  "Estimate startup budget and monthly running cost",
  "Identify the first distribution channel",
  "Set a success metric for a 30-day test",
];

function ValidationTab({
  idea,
  update,
  readiness,
}: {
  idea: IdeaProject;
  update: (p: Partial<IdeaProject>) => void;
  readiness: number;
}) {
  const [text, setText] = useState("");
  const done = idea.validation.filter((v) => v.done).length;

  const add = (t: string) => {
    if (!t.trim()) return;
    update({ validation: [...idea.validation, { id: rid(), text: t.trim(), done: false }] });
  };
  const toggle = (id: string) =>
    update({ validation: idea.validation.map((v) => (v.id === id ? { ...v, done: !v.done } : v)) });
  const patch = (id: string, t: string) =>
    update({ validation: idea.validation.map((v) => (v.id === id ? { ...v, text: t } : v)) });
  const remove = (id: string) => update({ validation: idea.validation.filter((v) => v.id !== id) });
  const loadStarter = () =>
    update({
      validation: [
        ...idea.validation,
        ...DEFAULT_VALIDATION.map((t) => ({ id: rid(), text: t, done: false })),
      ],
    });

  return (
    <div className="space-y-4">
      <div className="card">
        <div className="mb-1 flex items-center justify-between text-sm text-white/55">
          <span>Readiness · {done}/{idea.validation.length} checks done</span>
          <span className="font-semibold text-white">{readiness}%</span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
          <div className="h-full rounded-full bg-gradient-to-r from-amber-400 to-emerald-400" style={{ width: `${readiness}%` }} />
        </div>
      </div>

      <SectionCard title="Validation checklist">
        {idea.validation.length === 0 && (
          <button className="btn-ghost px-3 py-1.5 text-xs" onClick={loadStarter}>
            <Sparkles size={14} /> Load starter checklist
          </button>
        )}
        {idea.validation.map((v) => (
          <div key={v.id} className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2">
            <button onClick={() => toggle(v.id)}>
              {v.done ? <CheckCircle2 size={18} className="text-emerald-400" /> : <Circle size={18} className="text-white/30" />}
            </button>
            <input
              className={`flex-1 bg-transparent text-sm outline-none ${v.done ? "text-white/40 line-through" : "text-white"}`}
              value={v.text}
              onChange={(e) => patch(v.id, e.target.value)}
            />
            <button className="btn-ghost px-2 py-1 text-rose-300" onClick={() => remove(v.id)}>
              <Trash2 size={14} />
            </button>
          </div>
        ))}
        <div className="flex gap-2">
          <input
            className="input py-1.5"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                add(text);
                setText("");
              }
            }}
            placeholder="Add a validation step…"
          />
          <button
            className="btn-ghost px-3 py-1.5"
            onClick={() => {
              add(text);
              setText("");
            }}
            disabled={!text.trim()}
          >
            <Plus size={15} />
          </button>
        </div>
      </SectionCard>
    </div>
  );
}

/* ---------------- Notes & Links ---------------- */

function NotesTab({ idea, update }: { idea: IdeaProject; update: (p: Partial<IdeaProject>) => void }) {
  const [label, setLabel] = useState("");
  const [url, setUrl] = useState("");
  const add = () => {
    if (!label.trim()) return;
    const link: IdeaLink = { id: rid(), label: label.trim(), url: url.trim() || undefined };
    update({ links: [...idea.links, link] });
    setLabel("");
    setUrl("");
  };
  const remove = (id: string) => update({ links: idea.links.filter((l) => l.id !== id) });

  return (
    <div className="space-y-4">
      <SectionCard title="Notes">
        <textarea
          className="input min-h-[160px]"
          value={idea.notes || ""}
          onChange={(e) => update({ notes: e.target.value })}
          placeholder="Freeform notes, research, open questions…"
        />
      </SectionCard>

      <SectionCard title="Links & references">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr,1fr,auto]">
          <input className="input" placeholder="Label" value={label} onChange={(e) => setLabel(e.target.value)} />
          <input className="input" placeholder="URL" value={url} onChange={(e) => setUrl(e.target.value)} />
          <button className="btn-primary" onClick={add} disabled={!label.trim()}>
            <Plus size={16} />
          </button>
        </div>
        {idea.links.map((l) => (
          <div key={l.id} className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2">
            <div className="min-w-0">
              <div className="truncate text-sm font-medium text-white">{l.label}</div>
              {l.url && <div className="truncate text-xs text-white/40">{l.url}</div>}
            </div>
            <div className="flex shrink-0 gap-1">
              {l.url && (
                <a href={l.url} target="_blank" rel="noreferrer" className="btn-ghost px-2 py-1 text-xs">
                  Open
                </a>
              )}
              <button className="btn-ghost px-2 py-1 text-rose-300" onClick={() => remove(l.id)}>
                <Trash2 size={14} />
              </button>
            </div>
          </div>
        ))}
      </SectionCard>
    </div>
  );
}

/* ---------------- Edit meta ---------------- */

function EditModal({
  open,
  idea,
  onClose,
  onSave,
}: {
  open: boolean;
  idea: IdeaProject;
  onClose: () => void;
  onSave: (patch: Partial<IdeaProject>) => void;
}) {
  const [title, setTitle] = useState(idea.title);
  const [emoji, setEmoji] = useState(idea.emoji || "");
  const [category, setCategory] = useState<IdeaCategory>(idea.category);
  const [currency, setCurrency] = useState(idea.currency);

  useEffect(() => {
    if (open) {
      setTitle(idea.title);
      setEmoji(idea.emoji || "");
      setCategory(idea.category);
      setCurrency(idea.currency);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idea.id, open]);

  return (
    <Modal
      open={open}
      title="Edit idea"
      onClose={onClose}
      footer={
        <div className="flex justify-end gap-2">
          <button className="btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button
            className="btn-primary"
            onClick={() =>
              onSave({
                title: title.trim() || idea.title,
                emoji: emoji || undefined,
                category,
                currency: (currency || "USD").toUpperCase(),
              })
            }
          >
            Save
          </button>
        </div>
      }
    >
      <div className="space-y-3">
        <div className="grid grid-cols-[70px,1fr] gap-2">
          <input className="input text-center text-2xl" value={emoji} onChange={(e) => setEmoji(e.target.value)} />
          <input className="input" placeholder="Title" value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div>
            <label className="label">Category</label>
            <select className="input" value={category} onChange={(e) => setCategory(e.target.value as IdeaCategory)}>
              {CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Currency</label>
            <input className="input" value={currency} onChange={(e) => setCurrency(e.target.value.toUpperCase())} />
          </div>
        </div>
      </div>
    </Modal>
  );
}
