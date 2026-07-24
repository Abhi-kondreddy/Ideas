import { useEffect, useMemo, useState, type ReactNode } from "react";
import { motion } from "framer-motion";
import {
  Plus,
  Trash2,
  Clapperboard,
  ArrowLeft,
  Users,
  Wallet,
  MapPin,
  ScrollText,
  Camera,
  CalendarRange,
  Music,
  FileText,
  CalendarDays,
  Copy,
  Printer,
  CheckCircle2,
  Circle,
  DollarSign,
  Film,
  Lock,
  Clock,
  UtensilsCrossed,
  StickyNote,
  Sparkles,
  Lightbulb,
  ArrowUpRight,
} from "lucide-react";
import Modal from "../components/Modal";
import StatCard from "../components/StatCard";
import { useStore } from "../store/useStore";
import { money, convertMoney, shootDayDerived, shootDayResolved } from "../lib";
import { printDocument } from "../print";
import ProductionPrint from "../components/ProductionPrint";
import { CalendarBoard } from "./Calendar";
import type {
  Production,
  ProductionType,
  ProductionStatus,
  CrewMember,
  ProductionBudgetLine,
  ProductionPayment,
  ProductionLocation,
  Scene,
  Dialogue,
  ShotPlanItem,
  ShootDay,
  ProductionDoc,
  MusicSection,
} from "../types";

const rid = () => Math.random().toString(36).slice(2, 10);

const TYPES: { id: ProductionType; label: string; emoji: string }[] = [
  { id: "film", label: "Feature Film", emoji: "🎬" },
  { id: "short_film", label: "Short Film", emoji: "🎞️" },
  { id: "web_series", label: "Web Series", emoji: "📺" },
  { id: "music_video", label: "Music Video", emoji: "🎵" },
  { id: "commercial", label: "Commercial", emoji: "📣" },
  { id: "documentary", label: "Documentary", emoji: "🎥" },
  { id: "other", label: "Other", emoji: "✨" },
];
const typeMeta = (id: ProductionType) => TYPES.find((t) => t.id === id) || TYPES[0];

const STATUSES: { id: ProductionStatus; label: string; cls: string }[] = [
  { id: "development", label: "Development", cls: "border-white/20 bg-white/[0.05] text-white/60" },
  { id: "pre_production", label: "Pre-production", cls: "border-amber-400/40 bg-amber-400/10 text-amber-300" },
  { id: "production", label: "In Production", cls: "border-violet-400/40 bg-violet-400/10 text-violet-300" },
  { id: "post", label: "Post", cls: "border-sky-400/40 bg-sky-400/10 text-sky-300" },
  { id: "released", label: "Released", cls: "border-emerald-400/40 bg-emerald-400/10 text-emerald-300" },
  { id: "archived", label: "Archived", cls: "border-white/10 bg-white/[0.03] text-white/40" },
];
const statusMeta = (id: ProductionStatus) => STATUSES.find((s) => s.id === id) || STATUSES[0];

export default function Production() {
  return <ProductionWorkspace mode="projects" />;
}

export function ProductionConcepts() {
  return <ProductionWorkspace mode="concepts" />;
}

function ProductionWorkspace({ mode }: { mode: "projects" | "concepts" }) {
  const allProductions = useStore((s) => s.productions);
  const addProduction = useStore((s) => s.addProduction);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const fxRates = useStore((s) => s.fxRates);

  const isConceptMode = mode === "concepts";
  const productions = allProductions.filter((p) =>
    isConceptMode ? p.isConcept : !p.isConcept
  );
  const detail = allProductions.find((p) => p.id === detailId) || null;

  const baseCurrency = productions[0]?.currency || "USD";
  const totalBudget = useMemo(
    () =>
      productions.reduce((sum, p) => {
        const planned = p.budgetLines.reduce((s, l) => s + (l.planned || 0), 0);
        return sum + convertMoney(planned, p.currency, baseCurrency, fxRates);
      }, 0),
    [productions, baseCurrency, fxRates]
  );
  const inProd = productions.filter((p) => p.status === "production").length;

  if (detail) {
    return (
      <ProductionDetail prod={detail} mode={mode} onBack={() => setDetailId(null)} />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-white md:text-3xl">
            {isConceptMode ? "Concept Lab" : "Production Studio"}
          </h1>
          <p className="mt-1 text-sm text-white/50">
            {isConceptMode
              ? "Develop ideas fully — story, script, dialogue, music, budget, cast & crew — then move a qualified concept into a project."
              : "Plan films, music videos, web series & commercials — cast, budget, script, shots and shoot days."}
          </p>
        </div>
        <button className="btn-primary" onClick={() => setAddOpen(true)}>
          <Plus size={16} /> {isConceptMode ? "New concept" : "New production"}
        </button>
      </div>

      {!isConceptMode && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <StatCard
            label="Projects"
            value={productions.length}
            icon={<Clapperboard size={18} />}
            accent="#a855f7"
          />
          <StatCard
            label="In production"
            value={inProd}
            icon={<Film size={18} />}
            accent="#f472b6"
          />
          <StatCard
            label="Total planned budget"
            value={money(totalBudget, baseCurrency)}
            sub="Across all projects"
            icon={<DollarSign size={18} />}
            accent="#34d399"
          />
        </div>
      )}

      {productions.length === 0 ? (
        <div className="card grid place-items-center gap-3 py-16 text-center">
          <div className="grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-br from-fuchsia-500/30 to-cyan-400/20">
            {isConceptMode ? (
              <Lightbulb size={30} className="text-white" />
            ) : (
              <Clapperboard size={30} className="text-white" />
            )}
          </div>
          <div className="font-display text-lg font-semibold text-white">
            {isConceptMode ? "Start a new concept" : "Start your first production"}
          </div>
          <p className="max-w-md text-sm text-white/50">
            {isConceptMode
              ? "Flesh out the story, script, dialogue, music, budget and cast. When it's ready, move the whole thing into a production project in one click."
              : "Whether it's a Hollywood-scale film or a music video, plan every budget line, cast member, scene, shot and shoot day in one place."}
          </p>
          <button className="btn-primary mt-2" onClick={() => setAddOpen(true)}>
            <Plus size={16} /> {isConceptMode ? "New concept" : "New production"}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {productions.map((p, i) => (
            <ProductionCard
              key={p.id}
              prod={p}
              delay={i * 0.04}
              fxRates={fxRates}
              onOpen={() => setDetailId(p.id)}
            />
          ))}
        </div>
      )}

      <CreateModal
        open={addOpen}
        isConcept={isConceptMode}
        onClose={() => setAddOpen(false)}
        onCreate={(payload) => {
          const id = addProduction(payload);
          setAddOpen(false);
          setDetailId(id);
        }}
      />
    </div>
  );
}

function ProductionCard({
  prod,
  onOpen,
  delay,
  fxRates,
}: {
  prod: Production;
  onOpen: () => void;
  delay: number;
  fxRates: Record<string, number>;
}) {
  const tm = typeMeta(prod.type);
  const sm = statusMeta(prod.status);
  const planned = prod.budgetLines.reduce((s, l) => s + (l.planned || 0), 0);
  const paid = prod.payments
    .filter((p) => p.status === "paid")
    .reduce((s, p) => s + convertMoney(p.amount || 0, p.currency || prod.currency, prod.currency, fxRates), 0);
  const spentPct = planned > 0 ? Math.min(100, Math.round((paid / planned) * 100)) : 0;
  const shotDone = prod.shots.filter((s) => s.done).length;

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
            {prod.emoji || tm.emoji}
          </div>
          <div>
            <div className="font-display text-base font-bold leading-tight text-white">
              {prod.title}
            </div>
            <div className="text-[11px] uppercase tracking-wider text-white/40">
              {tm.label} · PRD-{prod.number}
            </div>
          </div>
        </div>
        <span className={`chip ${sm.cls}`}>{sm.label}</span>
      </div>

      {prod.logline && (
        <p className="mt-3 line-clamp-2 text-sm text-white/55">{prod.logline}</p>
      )}

      <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-white/50">
        <span className="inline-flex items-center gap-1">
          <Users size={13} /> {prod.crew.length}
        </span>
        <span className="inline-flex items-center gap-1">
          <ScrollText size={13} /> {prod.scenes.length} scenes
        </span>
        <span className="inline-flex items-center gap-1">
          <Camera size={13} /> {shotDone}/{prod.shots.length} shots
        </span>
        <span className="inline-flex items-center gap-1">
          <CalendarRange size={13} /> {prod.shootDays.length} days
        </span>
      </div>

      <div className="mt-4">
        <div className="mb-1 flex items-center justify-between text-[11px] text-white/45">
          <span>{money(paid, prod.currency)} spent</span>
          <span>{money(planned, prod.currency)} planned</span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-400"
            style={{ width: `${spentPct}%` }}
          />
        </div>
      </div>
    </motion.button>
  );
}

function CreateModal({
  open,
  onClose,
  onCreate,
  isConcept = false,
}: {
  open: boolean;
  onClose: () => void;
  onCreate: (p: { title: string } & Partial<Production>) => void;
  isConcept?: boolean;
}) {
  const [title, setTitle] = useState("");
  const [type, setType] = useState<ProductionType>("music_video");
  const [status, setStatus] = useState<ProductionStatus>("development");
  const [currency, setCurrency] = useState("USD");
  const [logline, setLogline] = useState("");
  const [startDate, setStartDate] = useState("");

  const reset = () => {
    setTitle("");
    setType("music_video");
    setStatus("development");
    setCurrency("USD");
    setLogline("");
    setStartDate("");
  };

  const submit = () => {
    if (!title.trim()) return;
    onCreate({
      title: title.trim(),
      type,
      status,
      isConcept: isConcept || undefined,
      currency: currency.trim().toUpperCase() || "USD",
      logline: logline.trim() || undefined,
      startDate: startDate || undefined,
      emoji: typeMeta(type).emoji,
    });
    reset();
  };

  return (
    <Modal
      open={open}
      title={isConcept ? "New concept" : "New production"}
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
            placeholder="e.g. Midnight Echo — Official MV"
            onKeyDown={(e) => e.key === "Enter" && submit()}
          />
        </div>
        <div>
          <label className="label">Type</label>
          <div className="flex flex-wrap gap-2">
            {TYPES.map((t) => (
              <button
                key={t.id}
                onClick={() => setType(t.id)}
                className={`chip ${
                  type === t.id
                    ? "border-violet-400/60 bg-violet-400/15 text-white"
                    : "border-white/10 text-white/60 hover:text-white"
                }`}
              >
                {t.emoji} {t.label}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label className="label">Status</label>
            <select
              className="input"
              value={status}
              onChange={(e) => setStatus(e.target.value as ProductionStatus)}
            >
              {STATUSES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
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
          <div>
            <label className="label">Start date</label>
            <input
              type="date"
              className="input"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </div>
        </div>
        <div>
          <label className="label">Logline (optional)</label>
          <textarea
            className="input min-h-[70px]"
            value={logline}
            onChange={(e) => setLogline(e.target.value)}
            placeholder="One-sentence pitch of the project…"
          />
        </div>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Detail view                                                         */
/* ------------------------------------------------------------------ */

type TabId =
  | "overview"
  | "team"
  | "budget"
  | "payments"
  | "locations"
  | "script"
  | "shots"
  | "schedule"
  | "calendar"
  | "music"
  | "docs";

function ProductionDetail({
  prod,
  mode,
  onBack,
}: {
  prod: Production;
  mode: "projects" | "concepts";
  onBack: () => void;
}) {
  const updateProduction = useStore((s) => s.updateProduction);
  const removeProduction = useStore((s) => s.removeProduction);
  const duplicateProduction = useStore((s) => s.duplicateProduction);
  const fxRates = useStore((s) => s.fxRates);
  const isConcept = mode === "concepts";
  const [tab, setTab] = useState<TabId>("overview");
  const [editOpen, setEditOpen] = useState(false);
  const [callDayId, setCallDayId] = useState<string | null>(null);

  // When a call sheet is requested, render it (via state) then print, and clear.
  useEffect(() => {
    if (!callDayId) return;
    const t = setTimeout(() => {
      printDocument("printing-callsheet", () => setCallDayId(null));
    }, 30);
    return () => clearTimeout(t);
  }, [callDayId]);

  const update = (patch: Partial<Production>) => updateProduction(prod.id, patch);

  const tm = typeMeta(prod.type);
  const sm = statusMeta(prod.status);

  const tabs: { id: TabId; label: string; icon: JSX.Element }[] = [
    { id: "overview", label: "Overview", icon: <Clapperboard size={15} /> },
    { id: "team", label: "Cast & Crew", icon: <Users size={15} /> },
    { id: "budget", label: "Budget", icon: <Wallet size={15} /> },
    { id: "payments", label: "Payments", icon: <DollarSign size={15} /> },
    { id: "locations", label: "Locations", icon: <MapPin size={15} /> },
    { id: "script", label: "Script & Scenes", icon: <ScrollText size={15} /> },
    { id: "shots", label: "Shot List", icon: <Camera size={15} /> },
    { id: "schedule", label: "Schedule", icon: <CalendarRange size={15} /> },
    { id: "calendar", label: "Calendar", icon: <CalendarDays size={15} /> },
    ...(prod.type === "music_video"
      ? [{ id: "music" as TabId, label: "Song", icon: <Music size={15} /> }]
      : []),
    { id: "docs", label: "Documents", icon: <FileText size={15} /> },
  ];

  const printDossier = () => printDocument("printing-production");

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button className="btn-ghost px-3" onClick={onBack} aria-label="Back">
            <ArrowLeft size={16} />
          </button>
          <div className="grid h-11 w-11 place-items-center rounded-xl bg-white/[0.05] text-2xl">
            {prod.emoji || tm.emoji}
          </div>
          <div>
            <h1 className="font-display text-xl font-bold text-white md:text-2xl">
              {prod.title}
            </h1>
            <div className="text-[11px] uppercase tracking-wider text-white/40">
              {tm.label} · {isConcept ? "CONCEPT" : `PRD-${prod.number}`}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isConcept && (
            <button
              className="btn-primary"
              title="Move this concept — with everything in it — into a production project"
              onClick={() => {
                if (
                  confirm(
                    `Move "${prod.title}" into a production project? Everything (story, script, music, budget, cast & crew) moves with it.`
                  )
                ) {
                  update({
                    isConcept: false,
                    status: prod.status === "development" ? "pre_production" : prod.status,
                  });
                  onBack();
                }
              }}
            >
              <ArrowUpRight size={15} /> Move to project
            </button>
          )}
          <select
            className="input w-auto py-2"
            value={prod.status}
            onChange={(e) => update({ status: e.target.value as ProductionStatus })}
          >
            {STATUSES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
          <span className={`chip hidden sm:inline-flex ${sm.cls}`}>{sm.label}</span>
          <button className="btn-ghost px-3" onClick={printDossier} title="Print dossier">
            <Printer size={16} />
          </button>
          <button className="btn-ghost px-3" onClick={() => setEditOpen(true)}>
            Edit
          </button>
          <button
            className="btn-ghost px-3"
            title="Duplicate"
            onClick={() => duplicateProduction(prod.id)}
          >
            <Copy size={16} />
          </button>
          <button
            className="btn-ghost px-3 text-rose-300 hover:bg-rose-500/10"
            title="Delete"
            onClick={() => {
              if (confirm(`Delete "${prod.title}"? This cannot be undone.`)) {
                removeProduction(prod.id);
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
                ? "border-violet-400/60 bg-violet-400/15 text-white"
                : "border-white/10 text-white/55 hover:text-white"
            }`}
          >
            {t.icon} {t.label}
          </button>
        ))}
      </div>

      {tab === "overview" && <OverviewTab prod={prod} fxRates={fxRates} />}
      {tab === "team" && <TeamTab prod={prod} update={update} />}
      {tab === "budget" && <BudgetTab prod={prod} update={update} fxRates={fxRates} />}
      {tab === "payments" && <PaymentsTab prod={prod} update={update} fxRates={fxRates} />}
      {tab === "locations" && <LocationsTab prod={prod} update={update} />}
      {tab === "script" && <ScriptTab prod={prod} update={update} />}
      {tab === "shots" && <ShotsTab prod={prod} update={update} />}
      {tab === "schedule" && (
        <ScheduleTab prod={prod} update={update} onPrintCallSheet={setCallDayId} />
      )}
      {tab === "calendar" && (
        <div>
          <p className="mb-3 text-sm text-white/50">
            Events for this project. Shoot days appear automatically, and anything
            you add here also shows on the main Calendar.
          </p>
          <CalendarBoard scope={{ mode: "project", productionId: prod.id }} />
        </div>
      )}
      {tab === "music" && prod.type === "music_video" && (
        <MusicTab prod={prod} update={update} />
      )}
      {tab === "docs" && <DocsTab prod={prod} update={update} />}

      <EditModal
        open={editOpen}
        prod={prod}
        onClose={() => setEditOpen(false)}
        onSave={(patch) => {
          update(patch);
          setEditOpen(false);
        }}
      />

      {/* Hidden print surface */}
      <ProductionPrint prod={prod} fxRates={fxRates} callDayId={callDayId} />
    </div>
  );
}

/* ---------------- Overview ---------------- */

function OverviewTab({ prod, fxRates }: { prod: Production; fxRates: Record<string, number> }) {
  const planned = prod.budgetLines.reduce((s, l) => s + (l.planned || 0), 0);
  const paid = prod.payments
    .filter((p) => p.status === "paid")
    .reduce((s, p) => s + convertMoney(p.amount || 0, p.currency || prod.currency, prod.currency, fxRates), 0);
  const pending = prod.payments
    .filter((p) => p.status === "pending")
    .reduce((s, p) => s + convertMoney(p.amount || 0, p.currency || prod.currency, prod.currency, fxRates), 0);
  const cast = prod.crew.filter((c) => c.isCast).length;
  const nextDay = [...prod.shootDays]
    .filter((d) => d.date)
    .sort((a, b) => (a.date || "").localeCompare(b.date || ""))
    .find((d) => (d.date || "") >= new Date().toISOString().slice(0, 10));
  const shotDone = prod.shots.filter((s) => s.done).length;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Budget planned" value={money(planned, prod.currency)} accent="#a855f7" />
        <StatCard
          label="Paid"
          value={money(paid, prod.currency)}
          sub={`${money(pending, prod.currency)} pending`}
          accent="#34d399"
        />
        <StatCard
          label="Cast & crew"
          value={prod.crew.length}
          sub={`${cast} cast`}
          accent="#f472b6"
        />
        <StatCard
          label="Shots"
          value={`${shotDone}/${prod.shots.length}`}
          sub={`${prod.scenes.length} scenes`}
          accent="#38bdf8"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="card lg:col-span-2 space-y-3">
          <h3 className="font-display text-sm font-bold text-white">Logline & synopsis</h3>
          {prod.logline ? (
            <p className="text-sm font-medium text-white/80">{prod.logline}</p>
          ) : (
            <p className="text-sm text-white/40">No logline yet — add one via Edit.</p>
          )}
          {prod.synopsis && (
            <p className="whitespace-pre-wrap text-sm text-white/60">{prod.synopsis}</p>
          )}
          <div className="flex flex-wrap gap-2 pt-1 text-xs text-white/50">
            {prod.genre && <span className="chip border-white/10">{prod.genre}</span>}
            {prod.startDate && (
              <span className="chip border-white/10">Start {prod.startDate}</span>
            )}
            {prod.endDate && <span className="chip border-white/10">End {prod.endDate}</span>}
            {(prod.tags || []).map((t) => (
              <span key={t} className="chip border-white/10">
                #{t}
              </span>
            ))}
          </div>
        </div>

        <div className="card space-y-3">
          <h3 className="font-display text-sm font-bold text-white">Next shoot day</h3>
          {nextDay ? (
            <div>
              <div className="font-display text-lg font-bold text-white">{nextDay.date}</div>
              <div className="text-sm text-white/55">
                Call {nextDay.callTime || "—"} · Wrap {nextDay.wrapTime || "—"}
              </div>
              <div className="mt-2 text-xs text-white/45">
                {(nextDay.sceneIds || []).length} scenes ·{" "}
                {(nextDay.crewIds || []).length} people ·{" "}
                {(nextDay.locationIds || []).length} locations
              </div>
            </div>
          ) : (
            <p className="text-sm text-white/40">No upcoming shoot days scheduled.</p>
          )}
        </div>
      </div>
    </div>
  );
}

/* ---------------- Team ---------------- */

function TeamTab({ prod, update }: { prod: Production; update: (p: Partial<Production>) => void }) {
  const empty: CrewMember = { id: "", name: "", role: "", isCast: false };
  const [form, setForm] = useState<CrewMember>(empty);
  const [editId, setEditId] = useState<string | null>(null);

  const save = () => {
    if (!form.name.trim()) return;
    if (editId) {
      update({ crew: prod.crew.map((c) => (c.id === editId ? { ...form, id: editId } : c)) });
    } else {
      update({ crew: [...prod.crew, { ...form, id: rid() }] });
    }
    setForm(empty);
    setEditId(null);
  };
  const remove = (id: string) => update({ crew: prod.crew.filter((c) => c.id !== id) });

  const cast = prod.crew.filter((c) => c.isCast);
  const crew = prod.crew.filter((c) => !c.isCast);

  const Row = (c: CrewMember) => (
    <div key={c.id} className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5">
      <div className="min-w-0">
        <div className="truncate text-sm font-semibold text-white">
          {c.name}{" "}
          {c.character && <span className="text-white/45">as {c.character}</span>}
        </div>
        <div className="truncate text-xs text-white/45">
          {c.role}
          {c.department ? ` · ${c.department}` : ""}
          {c.fee ? ` · ${money(c.fee, c.currency || prod.currency)}` : ""}
          {c.phone ? ` · ${c.phone}` : ""}
          {c.email ? ` · ${c.email}` : ""}
        </div>
      </div>
      <div className="flex shrink-0 gap-1">
        <button
          className="btn-ghost px-2 py-1 text-xs"
          onClick={() => {
            setForm(c);
            setEditId(c.id);
          }}
        >
          Edit
        </button>
        <button className="btn-ghost px-2 py-1 text-rose-300" onClick={() => remove(c.id)}>
          <Trash2 size={14} />
        </button>
      </div>
    </div>
  );

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      <div className="card space-y-3 lg:col-span-1">
        <h3 className="font-display text-sm font-bold text-white">
          {editId ? "Edit person" : "Add person"}
        </h3>
        <input
          className="input"
          placeholder="Name"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
        />
        <input
          className="input"
          placeholder="Role (e.g. Director, Lead actor, DP)"
          value={form.role}
          onChange={(e) => setForm({ ...form, role: e.target.value })}
        />
        <label className="flex items-center gap-2 text-sm text-white/70">
          <input
            type="checkbox"
            checked={!!form.isCast}
            onChange={(e) => setForm({ ...form, isCast: e.target.checked })}
          />
          This is a cast member (on-screen talent)
        </label>
        {form.isCast ? (
          <input
            className="input"
            placeholder="Character name"
            value={form.character || ""}
            onChange={(e) => setForm({ ...form, character: e.target.value })}
          />
        ) : (
          <input
            className="input"
            placeholder="Department (e.g. Camera, Sound)"
            value={form.department || ""}
            onChange={(e) => setForm({ ...form, department: e.target.value })}
          />
        )}
        <div className="grid grid-cols-2 gap-2">
          <input
            className="input"
            type="number"
            placeholder="Fee"
            value={form.fee ?? ""}
            onChange={(e) => setForm({ ...form, fee: e.target.value ? +e.target.value : undefined })}
          />
          <input
            className="input"
            placeholder="Currency"
            value={form.currency || ""}
            onChange={(e) => setForm({ ...form, currency: e.target.value.toUpperCase() })}
          />
        </div>
        <input
          className="input"
          placeholder="Phone"
          value={form.phone || ""}
          onChange={(e) => setForm({ ...form, phone: e.target.value })}
        />
        <input
          className="input"
          placeholder="Email"
          value={form.email || ""}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
        />
        <div className="flex gap-2">
          <button className="btn-primary flex-1" onClick={save} disabled={!form.name.trim()}>
            {editId ? "Save" : "Add"}
          </button>
          {editId && (
            <button
              className="btn-ghost"
              onClick={() => {
                setForm(empty);
                setEditId(null);
              }}
            >
              Cancel
            </button>
          )}
        </div>
      </div>

      <div className="space-y-4 lg:col-span-2">
        <div className="card space-y-2">
          <h3 className="font-display text-sm font-bold text-white">Cast ({cast.length})</h3>
          {cast.length ? cast.map(Row) : <p className="text-sm text-white/40">No cast yet.</p>}
        </div>
        <div className="card space-y-2">
          <h3 className="font-display text-sm font-bold text-white">Crew ({crew.length})</h3>
          {crew.length ? crew.map(Row) : <p className="text-sm text-white/40">No crew yet.</p>}
        </div>
      </div>
    </div>
  );
}

/* ---------------- Budget ---------------- */

function BudgetTab({
  prod,
  update,
  fxRates,
}: {
  prod: Production;
  update: (p: Partial<Production>) => void;
  fxRates: Record<string, number>;
}) {
  const [cat, setCat] = useState("");
  const [amt, setAmt] = useState("");

  const planned = prod.budgetLines.reduce((s, l) => s + (l.planned || 0), 0);
  const paidByCat = (category: string) =>
    prod.payments
      .filter((p) => p.status === "paid" && (p.label || "").toLowerCase().includes(category.toLowerCase()))
      .reduce((s, p) => s + convertMoney(p.amount || 0, p.currency || prod.currency, prod.currency, fxRates), 0);
  const paidTotal = prod.payments
    .filter((p) => p.status === "paid")
    .reduce((s, p) => s + convertMoney(p.amount || 0, p.currency || prod.currency, prod.currency, fxRates), 0);
  const usedPct = planned > 0 ? Math.min(100, Math.round((paidTotal / planned) * 100)) : 0;

  const add = () => {
    if (!cat.trim()) return;
    const line: ProductionBudgetLine = {
      id: rid(),
      category: cat.trim(),
      planned: amt ? +amt : 0,
    };
    update({ budgetLines: [...prod.budgetLines, line] });
    setCat("");
    setAmt("");
  };
  const patchLine = (id: string, p: Partial<ProductionBudgetLine>) =>
    update({ budgetLines: prod.budgetLines.map((l) => (l.id === id ? { ...l, ...p } : l)) });
  const remove = (id: string) =>
    update({ budgetLines: prod.budgetLines.filter((l) => l.id !== id) });

  return (
    <div className="space-y-4">
      <div className="card space-y-3">
        <div className="flex items-center justify-between text-sm">
          <span className="text-white/60">
            {money(paidTotal, prod.currency)} spent of {money(planned, prod.currency)} planned
          </span>
          <span className={usedPct > 100 ? "text-rose-300" : "text-white/60"}>{usedPct}%</span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className={`h-full rounded-full ${
              usedPct > 100
                ? "bg-rose-400"
                : "bg-gradient-to-r from-emerald-400 to-cyan-400"
            }`}
            style={{ width: `${usedPct}%` }}
          />
        </div>
      </div>

      <div className="card space-y-3">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr,140px,auto]">
          <input
            className="input"
            placeholder="Category (e.g. Camera rental)"
            value={cat}
            onChange={(e) => setCat(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && add()}
          />
          <input
            className="input"
            type="number"
            placeholder="Planned"
            value={amt}
            onChange={(e) => setAmt(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && add()}
          />
          <button className="btn-primary" onClick={add} disabled={!cat.trim()}>
            <Plus size={16} /> Add
          </button>
        </div>

        {prod.budgetLines.length === 0 ? (
          <p className="text-sm text-white/40">No budget lines yet.</p>
        ) : (
          <div className="space-y-2">
            {prod.budgetLines.map((l) => {
              const paid = paidByCat(l.category);
              return (
                <div
                  key={l.id}
                  className="grid grid-cols-[1fr,120px,auto] items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2"
                >
                  <input
                    className="bg-transparent text-sm font-medium text-white outline-none"
                    value={l.category}
                    onChange={(e) => patchLine(l.id, { category: e.target.value })}
                  />
                  <input
                    className="input py-1.5 text-right"
                    type="number"
                    value={l.planned}
                    onChange={(e) => patchLine(l.id, { planned: e.target.value ? +e.target.value : 0 })}
                  />
                  <div className="flex items-center gap-2">
                    <span className="w-24 text-right text-xs text-white/40">
                      {paid > 0 ? `${money(paid, prod.currency)} paid` : ""}
                    </span>
                    <button className="btn-ghost px-2 py-1 text-rose-300" onClick={() => remove(l.id)}>
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------------- Payments ---------------- */

function PaymentsTab({
  prod,
  update,
  fxRates,
}: {
  prod: Production;
  update: (p: Partial<Production>) => void;
  fxRates: Record<string, number>;
}) {
  const blank = {
    label: "",
    amount: "",
    personId: "",
    date: new Date().toISOString().slice(0, 10),
    status: "pending" as ProductionPayment["status"],
    method: "",
  };
  const [form, setForm] = useState(blank);

  const cv = (p: ProductionPayment) =>
    convertMoney(p.amount || 0, p.currency || prod.currency, prod.currency, fxRates);
  const paid = prod.payments.filter((p) => p.status === "paid").reduce((s, p) => s + cv(p), 0);
  const pending = prod.payments.filter((p) => p.status === "pending").reduce((s, p) => s + cv(p), 0);

  const add = () => {
    if (!form.label.trim()) return;
    const p: ProductionPayment = {
      id: rid(),
      label: form.label.trim(),
      amount: form.amount ? +form.amount : 0,
      currency: prod.currency,
      personId: form.personId || undefined,
      date: form.date || undefined,
      status: form.status,
      method: form.method || undefined,
    };
    update({ payments: [p, ...prod.payments] });
    setForm(blank);
  };
  const toggle = (id: string) =>
    update({
      payments: prod.payments.map((p) =>
        p.id === id ? { ...p, status: p.status === "paid" ? "pending" : "paid" } : p
      ),
    });
  const remove = (id: string) =>
    update({ payments: prod.payments.filter((p) => p.id !== id) });

  const personName = (id?: string) => prod.crew.find((c) => c.id === id)?.name;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <StatCard label="Paid" value={money(paid, prod.currency)} accent="#34d399" />
        <StatCard label="Pending" value={money(pending, prod.currency)} accent="#fbbf24" />
      </div>

      <div className="card space-y-3">
        <h3 className="font-display text-sm font-bold text-white">Record a payment</h3>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <input
            className="input"
            placeholder="What for? (e.g. DP fee)"
            value={form.label}
            onChange={(e) => setForm({ ...form, label: e.target.value })}
          />
          <select
            className="input"
            value={form.personId}
            onChange={(e) => setForm({ ...form, personId: e.target.value })}
          >
            <option value="">— link to person (optional) —</option>
            {prod.crew.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.role})
              </option>
            ))}
          </select>
          <input
            className="input"
            type="number"
            placeholder={`Amount (${prod.currency})`}
            value={form.amount}
            onChange={(e) => setForm({ ...form, amount: e.target.value })}
          />
          <input
            className="input"
            type="date"
            value={form.date}
            onChange={(e) => setForm({ ...form, date: e.target.value })}
          />
          <input
            className="input"
            placeholder="Method (e.g. Bank, Cash)"
            value={form.method}
            onChange={(e) => setForm({ ...form, method: e.target.value })}
          />
          <select
            className="input"
            value={form.status}
            onChange={(e) => setForm({ ...form, status: e.target.value as ProductionPayment["status"] })}
          >
            <option value="pending">Pending</option>
            <option value="paid">Paid</option>
          </select>
        </div>
        <button className="btn-primary" onClick={add} disabled={!form.label.trim()}>
          <Plus size={16} /> Add payment
        </button>
      </div>

      <div className="card space-y-2">
        {prod.payments.length === 0 ? (
          <p className="text-sm text-white/40">No payments recorded yet.</p>
        ) : (
          prod.payments.map((p) => (
            <div
              key={p.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5"
            >
              <button onClick={() => toggle(p.id)} className="shrink-0">
                {p.status === "paid" ? (
                  <CheckCircle2 size={18} className="text-emerald-400" />
                ) : (
                  <Circle size={18} className="text-white/30" />
                )}
              </button>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-semibold text-white">{p.label}</div>
                <div className="truncate text-xs text-white/45">
                  {personName(p.personId) ? `${personName(p.personId)} · ` : ""}
                  {p.date || ""}
                  {p.method ? ` · ${p.method}` : ""}
                </div>
              </div>
              <div className="shrink-0 text-right">
                <div className="text-sm font-semibold text-white">
                  {money(p.amount, p.currency || prod.currency)}
                </div>
                <span
                  className={`text-[10px] uppercase ${
                    p.status === "paid" ? "text-emerald-300" : "text-amber-300"
                  }`}
                >
                  {p.status}
                </span>
              </div>
              <button className="btn-ghost px-2 py-1 text-rose-300" onClick={() => remove(p.id)}>
                <Trash2 size={14} />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

/* ---------------- Locations ---------------- */

function LocationsTab({ prod, update }: { prod: Production; update: (p: Partial<Production>) => void }) {
  const blank: ProductionLocation = { id: "", name: "", intExt: "INT", permit: "none" };
  const [form, setForm] = useState<ProductionLocation>(blank);
  const [editId, setEditId] = useState<string | null>(null);

  const save = () => {
    if (!form.name.trim()) return;
    if (editId) {
      update({ locations: prod.locations.map((l) => (l.id === editId ? { ...form, id: editId } : l)) });
    } else {
      update({ locations: [...prod.locations, { ...form, id: rid() }] });
    }
    setForm(blank);
    setEditId(null);
  };
  const remove = (id: string) => update({ locations: prod.locations.filter((l) => l.id !== id) });

  const permitCls: Record<string, string> = {
    none: "text-white/40",
    needed: "text-rose-300",
    requested: "text-amber-300",
    secured: "text-emerald-300",
  };

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      <div className="card space-y-3">
        <h3 className="font-display text-sm font-bold text-white">
          {editId ? "Edit location" : "Add location"}
        </h3>
        <input
          className="input"
          placeholder="Name (e.g. Rooftop bar)"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
        />
        <input
          className="input"
          placeholder="Address"
          value={form.address || ""}
          onChange={(e) => setForm({ ...form, address: e.target.value })}
        />
        <div className="grid grid-cols-2 gap-2">
          <select
            className="input"
            value={form.intExt}
            onChange={(e) => setForm({ ...form, intExt: e.target.value as ProductionLocation["intExt"] })}
          >
            <option value="INT">INT</option>
            <option value="EXT">EXT</option>
            <option value="BOTH">INT/EXT</option>
          </select>
          <select
            className="input"
            value={form.permit}
            onChange={(e) => setForm({ ...form, permit: e.target.value as ProductionLocation["permit"] })}
          >
            <option value="none">No permit</option>
            <option value="needed">Permit needed</option>
            <option value="requested">Requested</option>
            <option value="secured">Secured</option>
          </select>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <input
            className="input"
            type="number"
            placeholder="Cost"
            value={form.cost ?? ""}
            onChange={(e) => setForm({ ...form, cost: e.target.value ? +e.target.value : undefined })}
          />
          <input
            className="input"
            placeholder="Contact"
            value={form.contact || ""}
            onChange={(e) => setForm({ ...form, contact: e.target.value })}
          />
        </div>
        <textarea
          className="input min-h-[60px]"
          placeholder="Notes"
          value={form.notes || ""}
          onChange={(e) => setForm({ ...form, notes: e.target.value })}
        />
        <div className="flex gap-2">
          <button className="btn-primary flex-1" onClick={save} disabled={!form.name.trim()}>
            {editId ? "Save" : "Add"}
          </button>
          {editId && (
            <button
              className="btn-ghost"
              onClick={() => {
                setForm(blank);
                setEditId(null);
              }}
            >
              Cancel
            </button>
          )}
        </div>
      </div>

      <div className="card space-y-2 lg:col-span-2">
        {prod.locations.length === 0 ? (
          <p className="text-sm text-white/40">No locations yet.</p>
        ) : (
          prod.locations.map((l) => (
            <div
              key={l.id}
              className="flex items-start justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5"
            >
              <div className="min-w-0">
                <div className="text-sm font-semibold text-white">
                  {l.name} <span className="text-white/40">· {l.intExt}</span>
                </div>
                {l.address && <div className="truncate text-xs text-white/45">{l.address}</div>}
                <div className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-white/45">
                  <span className={permitCls[l.permit || "none"]}>Permit: {l.permit}</span>
                  {l.cost ? <span>{money(l.cost, prod.currency)}</span> : null}
                  {l.contact ? <span>{l.contact}</span> : null}
                </div>
                {l.notes && <div className="mt-1 text-xs text-white/40">{l.notes}</div>}
              </div>
              <div className="flex shrink-0 gap-1">
                <button
                  className="btn-ghost px-2 py-1 text-xs"
                  onClick={() => {
                    setForm(l);
                    setEditId(l.id);
                  }}
                >
                  Edit
                </button>
                <button className="btn-ghost px-2 py-1 text-rose-300" onClick={() => remove(l.id)}>
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

/* ---------------- Script & Scenes ---------------- */

function ScriptTab({ prod, update }: { prod: Production; update: (p: Partial<Production>) => void }) {
  const [openId, setOpenId] = useState<string | null>(null);

  const addScene = () => {
    const scene: Scene = {
      id: rid(),
      sceneNo: String(prod.scenes.length + 1),
      intExt: "INT",
      timeOfDay: "Day",
      dialogues: [],
    };
    update({ scenes: [...prod.scenes, scene] });
    setOpenId(scene.id);
  };
  const patchScene = (id: string, p: Partial<Scene>) =>
    update({ scenes: prod.scenes.map((s) => (s.id === id ? { ...s, ...p } : s)) });
  const removeScene = (id: string) =>
    update({ scenes: prod.scenes.filter((s) => s.id !== id) });

  const addDialogue = (sceneId: string) => {
    const scene = prod.scenes.find((s) => s.id === sceneId);
    if (!scene) return;
    const d: Dialogue = { id: rid(), character: "", line: "" };
    patchScene(sceneId, { dialogues: [...(scene.dialogues || []), d] });
  };
  const patchDialogue = (sceneId: string, dId: string, p: Partial<Dialogue>) => {
    const scene = prod.scenes.find((s) => s.id === sceneId);
    if (!scene) return;
    patchScene(sceneId, {
      dialogues: (scene.dialogues || []).map((d) => (d.id === dId ? { ...d, ...p } : d)),
    });
  };
  const removeDialogue = (sceneId: string, dId: string) => {
    const scene = prod.scenes.find((s) => s.id === sceneId);
    if (!scene) return;
    patchScene(sceneId, { dialogues: (scene.dialogues || []).filter((d) => d.id !== dId) });
  };

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <button className="btn-primary" onClick={addScene}>
          <Plus size={16} /> Add scene
        </button>
      </div>

      {prod.scenes.length === 0 ? (
        <div className="card text-sm text-white/40">
          No scenes yet. Add scenes and write dialogue for each character.
        </div>
      ) : (
        prod.scenes.map((s) => {
          const open = openId === s.id;
          return (
            <div key={s.id} className="card space-y-3">
              <div className="flex items-center justify-between gap-2">
                <button
                  className="flex-1 text-left"
                  onClick={() => setOpenId(open ? null : s.id)}
                >
                  <div className="text-sm font-semibold text-white">
                    Scene {s.sceneNo} · {s.intExt}. {s.location || "—"} · {s.timeOfDay}
                  </div>
                  {s.description && !open && (
                    <div className="truncate text-xs text-white/45">{s.description}</div>
                  )}
                </button>
                <span className="chip border-white/10 text-white/40">
                  {(s.dialogues || []).length} lines
                </span>
                <button className="btn-ghost px-2 py-1 text-rose-300" onClick={() => removeScene(s.id)}>
                  <Trash2 size={14} />
                </button>
              </div>

              {open && (
                <div className="space-y-3 border-t border-white/10 pt-3">
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    <input
                      className="input"
                      placeholder="Scene #"
                      value={s.sceneNo || ""}
                      onChange={(e) => patchScene(s.id, { sceneNo: e.target.value })}
                    />
                    <select
                      className="input"
                      value={s.intExt}
                      onChange={(e) => patchScene(s.id, { intExt: e.target.value as Scene["intExt"] })}
                    >
                      <option value="INT">INT</option>
                      <option value="EXT">EXT</option>
                    </select>
                    <select
                      className="input"
                      value={s.location || ""}
                      onChange={(e) => patchScene(s.id, { location: e.target.value })}
                    >
                      <option value="">— location —</option>
                      {prod.locations.map((l) => (
                        <option key={l.id} value={l.name}>
                          {l.name}
                        </option>
                      ))}
                    </select>
                    <input
                      className="input"
                      placeholder="Time of day"
                      value={s.timeOfDay || ""}
                      onChange={(e) => patchScene(s.id, { timeOfDay: e.target.value })}
                    />
                  </div>
                  <textarea
                    className="input min-h-[60px]"
                    placeholder="Scene description / action"
                    value={s.description || ""}
                    onChange={(e) => patchScene(s.id, { description: e.target.value })}
                  />

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="label mb-0">Dialogue</span>
                      <button
                        className="btn-ghost px-2 py-1 text-xs"
                        onClick={() => addDialogue(s.id)}
                      >
                        <Plus size={13} /> Line
                      </button>
                    </div>
                    {(s.dialogues || []).map((d) => (
                      <div key={d.id} className="grid grid-cols-[130px,1fr,auto] gap-2">
                        <select
                          className="input py-1.5"
                          value={d.personId || d.character || ""}
                          onChange={(e) => {
                            const val = e.target.value;
                            const person = prod.crew.find((c) => c.id === val);
                            if (person) {
                              patchDialogue(s.id, d.id, {
                                personId: person.id,
                                character: person.character || person.name,
                              });
                            } else {
                              patchDialogue(s.id, d.id, { personId: undefined, character: val });
                            }
                          }}
                        >
                          <option value="">Character…</option>
                          {prod.crew
                            .filter((c) => c.isCast)
                            .map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.character || c.name}
                              </option>
                            ))}
                        </select>
                        <input
                          className="input py-1.5"
                          placeholder="Line…"
                          value={d.line}
                          onChange={(e) => patchDialogue(s.id, d.id, { line: e.target.value })}
                        />
                        <button
                          className="btn-ghost px-2 py-1 text-rose-300"
                          onClick={() => removeDialogue(s.id, d.id)}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    ))}
                    {(s.dialogues || []).length === 0 && (
                      <p className="text-xs text-white/35">No dialogue lines yet.</p>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })
      )}
    </div>
  );
}

/* ---------------- Shots ---------------- */

function ShotsTab({ prod, update }: { prod: Production; update: (p: Partial<Production>) => void }) {
  const isMV = prod.type === "music_video";
  const addShot = () => {
    const shot: ShotPlanItem = {
      id: rid(),
      shotNo: String(prod.shots.length + 1),
      type: "MS",
    };
    update({ shots: [...prod.shots, shot] });
  };
  const patch = (id: string, p: Partial<ShotPlanItem>) =>
    update({ shots: prod.shots.map((s) => (s.id === id ? { ...s, ...p } : s)) });
  const remove = (id: string) => update({ shots: prod.shots.filter((s) => s.id !== id) });

  const done = prod.shots.filter((s) => s.done).length;
  const sections = prod.music?.sections || [];

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-sm text-white/55">
          {done}/{prod.shots.length} shots captured
        </span>
        <button className="btn-primary" onClick={addShot}>
          <Plus size={16} /> Add shot
        </button>
      </div>

      {prod.shots.length === 0 ? (
        <div className="card text-sm text-white/40">
          No shots yet. Build your shot list with cuts, angles and camera moves.
        </div>
      ) : (
        <div className="card space-y-2">
          {prod.shots.map((s) => (
            <div
              key={s.id}
              className="space-y-2 rounded-xl border border-white/10 bg-white/[0.03] p-3"
            >
              <div className="flex items-center gap-2">
                <button onClick={() => patch(s.id, { done: !s.done })} className="shrink-0">
                  {s.done ? (
                    <CheckCircle2 size={18} className="text-emerald-400" />
                  ) : (
                    <Circle size={18} className="text-white/30" />
                  )}
                </button>
                <input
                  className="input w-16 py-1.5"
                  placeholder="#"
                  value={s.shotNo || ""}
                  onChange={(e) => patch(s.id, { shotNo: e.target.value })}
                />
                <input
                  className="input flex-1 py-1.5"
                  placeholder="Description of the shot"
                  value={s.description || ""}
                  onChange={(e) => patch(s.id, { description: e.target.value })}
                />
                <button className="btn-ghost px-2 py-1 text-rose-300" onClick={() => remove(s.id)}>
                  <Trash2 size={14} />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6">
                <input
                  className="input py-1.5"
                  placeholder="Type (WS/MS/CU)"
                  value={s.type || ""}
                  onChange={(e) => patch(s.id, { type: e.target.value })}
                />
                <input
                  className="input py-1.5"
                  placeholder="Angle"
                  value={s.angle || ""}
                  onChange={(e) => patch(s.id, { angle: e.target.value })}
                />
                <input
                  className="input py-1.5"
                  placeholder="Movement"
                  value={s.movement || ""}
                  onChange={(e) => patch(s.id, { movement: e.target.value })}
                />
                <input
                  className="input py-1.5"
                  placeholder="Lens"
                  value={s.lens || ""}
                  onChange={(e) => patch(s.id, { lens: e.target.value })}
                />
                <input
                  className="input py-1.5"
                  type="number"
                  placeholder="Secs"
                  value={s.durationSec ?? ""}
                  onChange={(e) => patch(s.id, { durationSec: e.target.value ? +e.target.value : undefined })}
                />
                {isMV ? (
                  <select
                    className="input py-1.5"
                    value={s.sectionId || ""}
                    onChange={(e) => patch(s.id, { sectionId: e.target.value || undefined })}
                  >
                    <option value="">— section —</option>
                    {sections.map((sec) => (
                      <option key={sec.id} value={sec.id}>
                        {sec.label}
                      </option>
                    ))}
                  </select>
                ) : (
                  <select
                    className="input py-1.5"
                    value={s.sceneId || ""}
                    onChange={(e) => patch(s.id, { sceneId: e.target.value || undefined })}
                  >
                    <option value="">— scene —</option>
                    {prod.scenes.map((sc) => (
                      <option key={sc.id} value={sc.id}>
                        Scene {sc.sceneNo}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ---------------- Schedule ---------------- */

function ScheduleTab({
  prod,
  update,
  onPrintCallSheet,
}: {
  prod: Production;
  update: (p: Partial<Production>) => void;
  onPrintCallSheet: (dayId: string) => void;
}) {
  const [editId, setEditId] = useState<string | null>(null);
  const addDay = () => {
    const day: ShootDay = {
      id: rid(),
      date: new Date().toISOString().slice(0, 10),
      callTime: "08:00",
      wrapTime: "18:00",
      locationIds: [],
      sceneIds: [],
      crewIds: [],
    };
    update({ shootDays: [...prod.shootDays, day] });
    setEditId(day.id);
  };
  const patch = (id: string, p: Partial<ShootDay>) =>
    update({ shootDays: prod.shootDays.map((d) => (d.id === id ? { ...d, ...p } : d)) });
  const remove = (id: string) =>
    update({ shootDays: prod.shootDays.filter((d) => d.id !== id) });

  const sorted = [...prod.shootDays].sort((a, b) => (a.date || "").localeCompare(b.date || ""));
  const editIndex = sorted.findIndex((d) => d.id === editId);
  const editDay = editIndex >= 0 ? sorted[editIndex] : null;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <span className="text-sm text-white/55">
          {prod.shootDays.length} shoot {prod.shootDays.length === 1 ? "day" : "days"}
        </span>
        <button className="btn-primary" onClick={addDay}>
          <Plus size={16} /> Add shoot day
        </button>
      </div>

      {sorted.length === 0 ? (
        <div className="card grid place-items-center gap-2 py-12 text-center">
          <div className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-violet-500/30 to-cyan-400/20">
            <CalendarRange size={22} className="text-white" />
          </div>
          <div className="font-display text-sm font-semibold text-white">No shoot days yet</div>
          <p className="max-w-sm text-sm text-white/45">
            Build each day step by step — pick a location, choose the scenes shot there,
            and cast &amp; shots fill in automatically.
          </p>
          <button className="btn-primary mt-1" onClick={addDay}>
            <Plus size={16} /> Add shoot day
          </button>
        </div>
      ) : (
        sorted.map((d, i) => (
          <ShootDayCard
            key={d.id}
            prod={prod}
            day={d}
            index={i}
            onOpen={() => setEditId(d.id)}
            onRemove={() => remove(d.id)}
            onPrint={() => onPrintCallSheet(d.id)}
          />
        ))
      )}

      <Modal
        open={!!editDay}
        size="xl"
        title={editDay ? `Day ${editIndex + 1} · shoot plan` : "Shoot day"}
        onClose={() => setEditId(null)}
        footer={
          editDay ? (
            <div className="flex justify-between gap-2">
              <button
                className="btn-ghost"
                onClick={() => {
                  onPrintCallSheet(editDay.id);
                }}
              >
                <Printer size={15} /> Call sheet
              </button>
              <button className="btn-primary" onClick={() => setEditId(null)}>
                Done
              </button>
            </div>
          ) : undefined
        }
      >
        {editDay && (
          <ShootDayEditor
            prod={prod}
            day={editDay}
            onPatch={(p) => patch(editDay.id, p)}
          />
        )}
      </Modal>
    </div>
  );
}

const WEEKDAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTH = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

function ShootDayCard({
  prod,
  day,
  index,
  onOpen,
  onRemove,
  onPrint,
}: {
  prod: Production;
  day: ShootDay;
  index: number;
  onOpen: () => void;
  onRemove: () => void;
  onPrint: () => void;
}) {
  const resolved = shootDayResolved(prod, day);
  const runtimeSec = resolved.shotIds.reduce((sum, id) => {
    const shot = prod.shots.find((x) => x.id === id);
    return sum + (shot?.durationSec || 0);
  }, 0);

  const summary = [
    `${(day.locationIds || []).length} loc`,
    `${(day.sceneIds || []).length} scenes`,
    `${resolved.crewIds.length} people`,
    `${resolved.shotIds.length} shots`,
  ].join("  ·  ");

  const fullDate = (() => {
    if (!day.date) return "No date set";
    const dt = new Date(day.date + "T00:00:00");
    if (isNaN(dt.getTime())) return day.date;
    return `${WEEKDAY[dt.getDay()]}, ${MONTH[dt.getMonth()]} ${dt.getDate()}`;
  })();

  return (
    <div className="card overflow-hidden !p-0">
      <div className="flex items-center gap-3 px-3 py-2.5">
        <button
          onClick={onOpen}
          className="group flex min-w-0 flex-1 items-center gap-3 text-left"
        >
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-violet-400/15 font-display text-sm font-bold text-violet-200">
            {index + 1}
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <span className="truncate">{fullDate}</span>
              <span className="shrink-0 font-normal text-white/40">
                {day.callTime || "--:--"}–{day.wrapTime || "--:--"}
              </span>
              {runtimeSec > 0 && (
                <span className="shrink-0 text-[11px] text-white/35">
                  ~{Math.round(runtimeSec / 60)}m
                </span>
              )}
            </div>
            <div className="truncate text-[11px] text-white/40">{summary}</div>
          </div>
          <span className="ml-auto shrink-0 text-[11px] text-white/30 opacity-0 transition group-hover:opacity-100">
            Open
          </span>
        </button>
        <div className="flex shrink-0 gap-1">
          <button
            className="btn-ghost px-2 py-1.5 text-xs"
            onClick={onPrint}
            title="Print call sheet"
          >
            <Printer size={14} />
          </button>
          <button
            className="btn-ghost px-2 py-1.5 text-rose-300 hover:bg-rose-500/10"
            onClick={onRemove}
            title="Delete day"
          >
            <Trash2 size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}

function ShootDayEditor({
  prod,
  day,
  onPatch,
}: {
  prod: Production;
  day: ShootDay;
  onPatch: (p: Partial<ShootDay>) => void;
}) {
  const toggleIn = (arr: string[] | undefined, id: string) => {
    const set = new Set(arr || []);
    set.has(id) ? set.delete(id) : set.add(id);
    return [...set];
  };

  const selectedLocNames = new Set(
    prod.locations.filter((l) => (day.locationIds || []).includes(l.id)).map((l) => l.name)
  );
  const hasLocations = (day.locationIds || []).length > 0;
  const matchingScenes = prod.scenes.filter(
    (s) => s.location && selectedLocNames.has(s.location)
  );
  const unassignedScenes = prod.scenes.filter((s) => !s.location);
  const derived = shootDayDerived(prod, day.sceneIds || []);

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 pb-3">
        <input
          className="input w-auto py-1.5"
          type="date"
          value={day.date || ""}
          onChange={(e) => onPatch({ date: e.target.value })}
        />
        <div className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-2.5 py-1.5">
          <Clock size={13} className="text-emerald-300" />
          <input
            className="w-[68px] bg-transparent text-sm text-white outline-none [color-scheme:dark]"
            type="time"
            value={day.callTime || ""}
            onChange={(e) => onPatch({ callTime: e.target.value })}
          />
          <span className="text-white/25">→</span>
          <input
            className="w-[68px] bg-transparent text-sm text-white outline-none [color-scheme:dark]"
            type="time"
            value={day.wrapTime || ""}
            onChange={(e) => onPatch({ wrapTime: e.target.value })}
          />
        </div>
      </div>

      <div className="divide-y divide-white/5">
        <Section icon={<MapPin size={13} />} title="Location" accent="#38bdf8">
          <ChipPick
            options={prod.locations.map((l) => ({ id: l.id, label: l.name }))}
            selected={day.locationIds || []}
            emptyText="No locations yet — add them in the Locations tab."
            onToggle={(id) => onPatch({ locationIds: toggleIn(day.locationIds, id) })}
          />
        </Section>

        <Section
          icon={<ScrollText size={13} />}
          title="Scenes"
          hint={hasLocations ? "at this location" : undefined}
          accent="#a855f7"
        >
          {!hasLocations ? (
            <p className="text-xs text-white/35">
              Pick a location first to see its scenes.
            </p>
          ) : matchingScenes.length === 0 && unassignedScenes.length === 0 ? (
            <p className="text-xs text-white/35">
              No scenes at this location — set scene locations in Script &amp; Scenes.
            </p>
          ) : (
            <div className="space-y-2">
              <ChipPick
                options={matchingScenes.map((s) => ({
                  id: s.id,
                  label: `Sc ${s.sceneNo} · ${s.intExt}. ${s.timeOfDay || ""}`.trim(),
                }))}
                selected={day.sceneIds || []}
                emptyText="No scenes match this location."
                onToggle={(id) => onPatch({ sceneIds: toggleIn(day.sceneIds, id) })}
              />
              {unassignedScenes.length > 0 && (
                <details>
                  <summary className="cursor-pointer text-[11px] text-white/40 hover:text-white/70">
                    + {unassignedScenes.length} scene
                    {unassignedScenes.length === 1 ? "" : "s"} with no location
                  </summary>
                  <div className="mt-2">
                    <ChipPick
                      options={unassignedScenes.map((s) => ({
                        id: s.id,
                        label: `Sc ${s.sceneNo}`,
                      }))}
                      selected={day.sceneIds || []}
                      emptyText=""
                      onToggle={(id) => onPatch({ sceneIds: toggleIn(day.sceneIds, id) })}
                    />
                  </div>
                </details>
              )}
            </div>
          )}
        </Section>

        <Section
          icon={<Users size={13} />}
          title="People"
          hint={derived.crewIds.length > 0 ? "auto from scenes" : undefined}
          accent="#f472b6"
        >
          <ChipPick
            options={prod.crew.map((c) => ({
              id: c.id,
              label: c.isCast && c.character ? `${c.name} (${c.character})` : c.name,
            }))}
            selected={day.crewIds || []}
            locked={derived.crewIds}
            lockedHint="Auto-added from a selected scene's dialogue — deselect the scene to unlink"
            emptyText="No people yet — add cast & crew first."
            onToggle={(id) => onPatch({ crewIds: toggleIn(day.crewIds, id) })}
          />
        </Section>

        <Section
          icon={<Camera size={13} />}
          title="Shots"
          hint={derived.shotIds.length > 0 ? "auto from scenes" : undefined}
          accent="#34d399"
        >
          <ChipPick
            options={prod.shots.map((s) => ({
              id: s.id,
              label: `#${s.shotNo || "?"}${s.type ? ` ${s.type}` : ""}`,
            }))}
            selected={day.shotIds || []}
            locked={derived.shotIds}
            lockedHint="Auto-added from a selected scene — deselect the scene to unlink"
            emptyText="No shots yet — build the shot list first."
            onToggle={(id) => onPatch({ shotIds: toggleIn(day.shotIds, id) })}
          />
        </Section>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
        <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3">
          <UtensilsCrossed size={15} className="shrink-0 text-amber-300/80" />
          <input
            className="w-full bg-transparent py-2.5 text-sm text-white outline-none placeholder:text-white/30"
            placeholder="Meals / catering"
            value={day.meals || ""}
            onChange={(e) => onPatch({ meals: e.target.value })}
          />
        </div>
        <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3">
          <StickyNote size={15} className="shrink-0 text-sky-300/80" />
          <input
            className="w-full bg-transparent py-2.5 text-sm text-white outline-none placeholder:text-white/30"
            placeholder="Notes for the day"
            value={day.notes || ""}
            onChange={(e) => onPatch({ notes: e.target.value })}
          />
        </div>
      </div>
    </div>
  );
}

function Section({
  icon,
  title,
  hint,
  accent,
  children,
}: {
  icon: JSX.Element;
  title: string;
  hint?: string;
  accent: string;
  children: ReactNode;
}) {
  return (
    <div className="py-3 first:pt-0 last:pb-0">
      <div className="mb-2 flex items-center gap-2">
        <span style={{ color: accent }}>{icon}</span>
        <span className="text-[11px] font-semibold uppercase tracking-wider text-white/55">
          {title}
        </span>
        {hint && (
          <span className="ml-auto inline-flex items-center gap-1 text-[10px] text-white/35">
            <Sparkles size={10} /> {hint}
          </span>
        )}
      </div>
      {children}
    </div>
  );
}

function ChipPick({
  options,
  selected,
  onToggle,
  locked = [],
  lockedHint,
  emptyText,
}: {
  options: { id: string; label: string }[];
  selected: string[];
  onToggle: (id: string) => void;
  locked?: string[];
  lockedHint?: string;
  emptyText: string;
}) {
  if (options.length === 0) {
    return <p className="text-xs text-white/30">{emptyText}</p>;
  }
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((o) => {
        const isLocked = locked.includes(o.id);
        const on = isLocked || selected.includes(o.id);
        return (
          <button
            key={o.id}
            onClick={() => !isLocked && onToggle(o.id)}
            disabled={isLocked}
            title={isLocked ? lockedHint : undefined}
            className={`chip transition ${
              isLocked
                ? "cursor-not-allowed border-cyan-400/50 bg-cyan-400/10 text-cyan-200/90"
                : on
                ? "border-violet-400/60 bg-violet-400/20 text-white shadow-[0_0_0_1px_rgba(167,139,250,0.3)]"
                : "border-white/10 text-white/50 hover:border-white/25 hover:text-white"
            }`}
          >
            {isLocked ? (
              <Lock size={11} className="opacity-70" />
            ) : on ? (
              <CheckCircle2 size={12} />
            ) : null}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/* ---------------- Music ---------------- */

function MusicTab({ prod, update }: { prod: Production; update: (p: Partial<Production>) => void }) {
  const music = prod.music || {};
  const patchMusic = (p: Partial<typeof music>) => update({ music: { ...music, ...p } });
  const sections = music.sections || [];

  const addSection = () => {
    const sec: MusicSection = { id: rid(), label: "Verse" };
    patchMusic({ sections: [...sections, sec] });
  };
  const patchSection = (id: string, p: Partial<MusicSection>) =>
    patchMusic({ sections: sections.map((s) => (s.id === id ? { ...s, ...p } : s)) });
  const removeSection = (id: string) =>
    patchMusic({ sections: sections.filter((s) => s.id !== id) });

  return (
    <div className="space-y-4">
      <div className="card space-y-3">
        <h3 className="font-display text-sm font-bold text-white">Song details</h3>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <input
            className="input"
            placeholder="Artist"
            value={music.artist || ""}
            onChange={(e) => patchMusic({ artist: e.target.value })}
          />
          <input
            className="input"
            placeholder="Song title"
            value={music.songTitle || ""}
            onChange={(e) => patchMusic({ songTitle: e.target.value })}
          />
          <input
            className="input"
            type="number"
            placeholder="BPM"
            value={music.bpm ?? ""}
            onChange={(e) => patchMusic({ bpm: e.target.value ? +e.target.value : undefined })}
          />
          <input
            className="input"
            placeholder="Key (e.g. A minor)"
            value={music.songKey || ""}
            onChange={(e) => patchMusic({ songKey: e.target.value })}
          />
          <input
            className="input"
            type="number"
            placeholder="Duration (seconds)"
            value={music.durationSec ?? ""}
            onChange={(e) => patchMusic({ durationSec: e.target.value ? +e.target.value : undefined })}
          />
        </div>
      </div>

      <div className="card space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-sm font-bold text-white">
            Song breakdown ({sections.length})
          </h3>
          <button className="btn-ghost px-2 py-1 text-xs" onClick={addSection}>
            <Plus size={13} /> Section
          </button>
        </div>
        {sections.length === 0 ? (
          <p className="text-sm text-white/40">
            Break the song into sections (Intro, Verse, Chorus…) then map shots to each.
          </p>
        ) : (
          sections.map((s) => (
            <div
              key={s.id}
              className="grid grid-cols-[1fr,90px,90px,auto] gap-2 rounded-xl border border-white/10 bg-white/[0.03] p-2"
            >
              <input
                className="input py-1.5"
                placeholder="Label (e.g. Chorus 1)"
                value={s.label}
                onChange={(e) => patchSection(s.id, { label: e.target.value })}
              />
              <input
                className="input py-1.5"
                type="number"
                placeholder="Start s"
                value={s.startSec ?? ""}
                onChange={(e) => patchSection(s.id, { startSec: e.target.value ? +e.target.value : undefined })}
              />
              <input
                className="input py-1.5"
                type="number"
                placeholder="End s"
                value={s.endSec ?? ""}
                onChange={(e) => patchSection(s.id, { endSec: e.target.value ? +e.target.value : undefined })}
              />
              <button
                className="btn-ghost px-2 py-1 text-rose-300"
                onClick={() => removeSection(s.id)}
              >
                <Trash2 size={14} />
              </button>
              <input
                className="input col-span-4 py-1.5"
                placeholder="Lyric / notes for this section"
                value={s.lyric || ""}
                onChange={(e) => patchSection(s.id, { lyric: e.target.value })}
              />
            </div>
          ))
        )}
      </div>
    </div>
  );
}

/* ---------------- Documents ---------------- */

function DocsTab({ prod, update }: { prod: Production; update: (p: Partial<Production>) => void }) {
  const [label, setLabel] = useState("");
  const [url, setUrl] = useState("");
  const [kind, setKind] = useState("");

  const add = () => {
    if (!label.trim()) return;
    const doc: ProductionDoc = {
      id: rid(),
      label: label.trim(),
      url: url.trim() || undefined,
      kind: kind.trim() || undefined,
    };
    update({ docs: [...prod.docs, doc] });
    setLabel("");
    setUrl("");
    setKind("");
  };
  const toggle = (id: string) =>
    update({ docs: prod.docs.map((d) => (d.id === id ? { ...d, done: !d.done } : d)) });
  const remove = (id: string) => update({ docs: prod.docs.filter((d) => d.id !== id) });

  return (
    <div className="space-y-4">
      <div className="card space-y-3">
        <h3 className="font-display text-sm font-bold text-white">Add document</h3>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr,1fr,140px,auto]">
          <input
            className="input"
            placeholder="Label (e.g. Shooting script v2)"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
          />
          <input
            className="input"
            placeholder="Link (optional)"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
          />
          <input
            className="input"
            placeholder="Kind"
            value={kind}
            onChange={(e) => setKind(e.target.value)}
          />
          <button className="btn-primary" onClick={add} disabled={!label.trim()}>
            <Plus size={16} />
          </button>
        </div>
      </div>

      <div className="card space-y-2">
        {prod.docs.length === 0 ? (
          <p className="text-sm text-white/40">
            No documents yet. Track scripts, contracts, mood boards, releases…
          </p>
        ) : (
          prod.docs.map((d) => (
            <div
              key={d.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5"
            >
              <button onClick={() => toggle(d.id)} className="shrink-0">
                {d.done ? (
                  <CheckCircle2 size={18} className="text-emerald-400" />
                ) : (
                  <Circle size={18} className="text-white/30" />
                )}
              </button>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-semibold text-white">{d.label}</div>
                {d.kind && <div className="text-xs text-white/45">{d.kind}</div>}
              </div>
              {d.url && (
                <a
                  href={d.url}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-ghost px-2 py-1 text-xs"
                >
                  Open
                </a>
              )}
              <button className="btn-ghost px-2 py-1 text-rose-300" onClick={() => remove(d.id)}>
                <Trash2 size={14} />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

/* ---------------- Edit meta modal ---------------- */

function EditModal({
  open,
  prod,
  onClose,
  onSave,
}: {
  open: boolean;
  prod: Production;
  onClose: () => void;
  onSave: (patch: Partial<Production>) => void;
}) {
  const [form, setForm] = useState<Partial<Production>>(prod);

  // Re-sync when a different production or a re-open happens.
  useEffect(() => {
    if (open) setForm(prod);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prod.id, open]);

  return (
    <Modal
      open={open}
      title="Edit production"
      size="lg"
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
                title: (form.title || "").trim() || prod.title,
                type: form.type,
                emoji: form.emoji,
                currency: (form.currency || "USD").toUpperCase(),
                genre: form.genre,
                logline: form.logline,
                synopsis: form.synopsis,
                startDate: form.startDate,
                endDate: form.endDate,
                tags: form.tags,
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
          <input
            className="input text-center text-2xl"
            value={form.emoji || ""}
            onChange={(e) => setForm({ ...form, emoji: e.target.value })}
          />
          <input
            className="input"
            placeholder="Title"
            value={form.title || ""}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
          />
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <select
            className="input"
            value={form.type}
            onChange={(e) => setForm({ ...form, type: e.target.value as ProductionType })}
          >
            {TYPES.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
          <input
            className="input"
            placeholder="Genre"
            value={form.genre || ""}
            onChange={(e) => setForm({ ...form, genre: e.target.value })}
          />
          <input
            className="input"
            placeholder="Currency"
            value={form.currency || ""}
            onChange={(e) => setForm({ ...form, currency: e.target.value.toUpperCase() })}
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="label">Start date</label>
            <input
              className="input"
              type="date"
              value={form.startDate || ""}
              onChange={(e) => setForm({ ...form, startDate: e.target.value })}
            />
          </div>
          <div>
            <label className="label">End date</label>
            <input
              className="input"
              type="date"
              value={form.endDate || ""}
              onChange={(e) => setForm({ ...form, endDate: e.target.value })}
            />
          </div>
        </div>
        <textarea
          className="input min-h-[60px]"
          placeholder="Logline"
          value={form.logline || ""}
          onChange={(e) => setForm({ ...form, logline: e.target.value })}
        />
        <textarea
          className="input min-h-[90px]"
          placeholder="Synopsis"
          value={form.synopsis || ""}
          onChange={(e) => setForm({ ...form, synopsis: e.target.value })}
        />
        <input
          className="input"
          placeholder="Tags (comma separated)"
          value={(form.tags || []).join(", ")}
          onChange={(e) =>
            setForm({
              ...form,
              tags: e.target.value
                .split(",")
                .map((t) => t.trim())
                .filter(Boolean),
            })
          }
        />
      </div>
    </Modal>
  );
}
