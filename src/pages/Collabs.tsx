import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  Plus,
  Trash2,
  Handshake,
  DollarSign,
  Wallet,
  CircleDollarSign,
  CheckCircle2,
  Circle,
  CircleDot,
  CalendarClock,
  ExternalLink,
  Mail,
  Phone,
  Link2,
} from "lucide-react";
import Modal from "../components/Modal";
import StatCard from "../components/StatCard";
import { useStore } from "../store/useStore";
import { money, firstFormatId, convertMoney } from "../lib";
import type {
  Collaboration,
  CollabStatus,
  CollabDeliverable,
  CollabDeliverableStatus,
  CollabPaymentStatus,
} from "../types";

const STATUSES: { id: CollabStatus; label: string; cls: string }[] = [
  { id: "lead", label: "Lead", cls: "border-white/20 bg-white/[0.05] text-white/60" },
  { id: "negotiating", label: "Negotiating", cls: "border-amber-400/40 bg-amber-400/10 text-amber-300" },
  { id: "confirmed", label: "Confirmed", cls: "border-sky-400/40 bg-sky-400/10 text-sky-300" },
  { id: "in_progress", label: "In progress", cls: "border-violet-400/40 bg-violet-400/10 text-violet-300" },
  { id: "delivered", label: "Delivered", cls: "border-cyan-400/40 bg-cyan-400/10 text-cyan-300" },
  { id: "paid", label: "Paid", cls: "border-emerald-400/40 bg-emerald-400/10 text-emerald-300" },
  { id: "archived", label: "Archived", cls: "border-white/10 bg-white/[0.03] text-white/40" },
];
const statusMeta = (id: string) => STATUSES.find((s) => s.id === id) || STATUSES[0];

const DELIVERABLE_NEXT: Record<CollabDeliverableStatus, CollabDeliverableStatus> = {
  todo: "in_progress",
  in_progress: "done",
  done: "todo",
};

export default function Collabs() {
  const { collaborations, pillars, addCollab } = useStore();
  const fxRates = useStore((s) => s.fxRates);
  const [filter, setFilter] = useState<CollabStatus | "all">("all");
  const [detailId, setDetailId] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({
    brand: "",
    campaign: "",
    status: "lead" as CollabStatus,
    pillarId: "",
    value: "",
    currency: collaborations[0]?.currency || "USD",
    startDate: new Date().toISOString().slice(0, 10),
    dueDate: "",
  });

  const primaryCurrency = collaborations[0]?.currency || "USD";
  const cv = (amount: number, currency: string) =>
    convertMoney(amount, currency, primaryCurrency, fxRates);
  const active = collaborations.filter((c) => c.status !== "archived" && c.status !== "paid");
  const pipelineValue = active.reduce((s, c) => s + cv(c.value || 0, c.currency), 0);
  const confirmedValue = collaborations
    .filter((c) => ["confirmed", "in_progress", "delivered", "paid"].includes(c.status))
    .reduce((s, c) => s + cv(c.value || 0, c.currency), 0);
  const collected = collaborations.reduce(
    (s, c) =>
      s +
      c.payments
        .filter((p) => p.status === "paid")
        .reduce((x, p) => x + cv(p.amount, p.currency), 0),
    0
  );
  const outstanding = collaborations.reduce(
    (s, c) =>
      s +
      c.payments
        .filter((p) => p.status !== "paid")
        .reduce((x, p) => x + cv(p.amount, p.currency), 0),
    0
  );
  const mixedCurrency =
    new Set([
      ...collaborations.map((c) => c.currency),
      ...collaborations.flatMap((c) => c.payments.map((p) => p.currency)),
    ]).size > 1;

  const shown = useMemo(() => {
    const list = filter === "all" ? collaborations : collaborations.filter((c) => c.status === filter);
    return [...list].sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));
  }, [collaborations, filter]);

  const counts = useMemo(() => {
    const m: Record<string, number> = { all: collaborations.length };
    STATUSES.forEach((s) => (m[s.id] = collaborations.filter((c) => c.status === s.id).length));
    return m;
  }, [collaborations]);

  const submitAdd = () => {
    if (!form.brand.trim()) return;
    const id = addCollab({
      brand: form.brand.trim(),
      campaign: form.campaign.trim() || undefined,
      status: form.status,
      pillarId: form.pillarId || undefined,
      value: Number(form.value) || 0,
      currency: form.currency,
      startDate: form.startDate || undefined,
      dueDate: form.dueDate || undefined,
    });
    setForm({ ...form, brand: "", campaign: "", value: "", dueDate: "" });
    setAddOpen(false);
    setDetailId(id);
  };

  const detail = collaborations.find((c) => c.id === detailId) || null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">Collaborations</h1>
          <p className="mt-1 text-white/50">
            Manage brand deals end-to-end — deliverables, deadlines and payments. Due dates sync to your calendar; payments feed Monetization.
          </p>
        </div>
        <button className="btn-primary" onClick={() => setAddOpen(true)}>
          <Plus size={16} /> Add collaboration
        </button>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Active deals" value={String(active.length)} sub="in the pipeline" icon={<Handshake size={18} />} accent="#a855f7" delay={0.02} />
        <StatCard label="Pipeline value" value={money(pipelineValue, primaryCurrency)} sub="active deals" icon={<CircleDollarSign size={18} />} accent="#22d3ee" delay={0.06} />
        <StatCard label="Collected" value={money(collected, primaryCurrency)} sub="payments received" icon={<Wallet size={18} />} accent="#34d399" delay={0.1} />
        <StatCard label="Outstanding" value={money(outstanding, primaryCurrency)} sub="awaiting payment" icon={<DollarSign size={18} />} accent="#fbbf24" delay={0.14} />
      </div>

      {mixedCurrency && (
        <div className="rounded-xl border border-amber-400/30 bg-amber-400/10 p-2.5 text-xs text-amber-200">
          Deals use multiple currencies. Totals are shown in {primaryCurrency} without conversion,
          so mixed-currency sums are approximate.
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <FilterChip label={`All (${counts.all})`} active={filter === "all"} onClick={() => setFilter("all")} />
        {STATUSES.map((s) =>
          counts[s.id] > 0 ? (
            <FilterChip key={s.id} label={`${s.label} (${counts[s.id]})`} active={filter === s.id} onClick={() => setFilter(s.id)} />
          ) : null
        )}
      </div>

      {shown.length === 0 ? (
        <div className="card text-sm text-white/40">
          {collaborations.length === 0
            ? "No collaborations yet. Add your first brand deal to start tracking deliverables and payments."
            : "No collaborations match this filter."}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {shown.map((c, idx) => (
            <CollabCard key={c.id} collab={c} idx={idx} pillars={pillars} onOpen={() => setDetailId(c.id)} />
          ))}
        </div>
      )}

      <AddModal open={addOpen} onClose={() => setAddOpen(false)} form={form} setForm={setForm} onSubmit={submitAdd} pillars={pillars} />
      {detail && <CollabDetail collab={detail} onClose={() => setDetailId(null)} />}
    </div>
  );
}

function FilterChip({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`chip transition ${active ? "border-violet-400/50 bg-violet-500/15 text-violet-100" : "border-white/10 bg-white/[0.03] text-white/50 hover:text-white"}`}
    >
      {label}
    </button>
  );
}

function CollabCard({
  collab,
  idx,
  pillars,
  onOpen,
}: {
  collab: Collaboration;
  idx: number;
  pillars: { id: string; name: string; color: string; icon: string }[];
  onOpen: () => void;
}) {
  const meta = statusMeta(collab.status);
  const pillar = pillars.find((p) => p.id === collab.pillarId);
  const doneCount = collab.deliverables.filter((d) => d.status === "done").length;
  const delivTotal = collab.deliverables.length;
  const delivPct = delivTotal ? (doneCount / delivTotal) * 100 : 0;
  const paidSum = collab.payments.filter((p) => p.status === "paid").reduce((s, p) => s + p.amount, 0);
  const paySum = collab.payments.reduce((s, p) => s + p.amount, 0);
  const nextDue = collab.deliverables
    .filter((d) => d.dueDate && d.status !== "done")
    .map((d) => d.dueDate as string)
    .sort()[0];

  return (
    <motion.button
      layout
      onClick={onOpen}
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: idx * 0.03 }}
      className="card glass-hover text-left"
    >
      <div className="mb-2 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="truncate font-display text-base font-semibold text-white">{collab.brand}</h3>
          {collab.campaign && <div className="truncate text-xs text-white/50">{collab.campaign}</div>}
        </div>
        <span className={`chip shrink-0 ${meta.cls}`}>{meta.label}</span>
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-1.5">
        {pillar && (
          <span className="chip border-white/10 text-white/60" style={{ borderColor: `${pillar.color}55` }}>
            {pillar.icon} {pillar.name}
          </span>
        )}
        <span className="chip border-white/10 text-white/60">{money(collab.value, collab.currency)}</span>
        {nextDue && (
          <span className="chip border-amber-400/30 bg-amber-400/5 text-amber-200/80">
            <CalendarClock size={12} /> {nextDue}
          </span>
        )}
      </div>

      <div className="space-y-2.5">
        <div>
          <div className="mb-1 flex items-center justify-between text-[11px] text-white/40">
            <span>Deliverables</span>
            <span>{doneCount}/{delivTotal}</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
            <div className="h-full rounded-full bg-gradient-to-r from-fuchsia-500 to-cyan-400" style={{ width: `${delivPct}%` }} />
          </div>
        </div>
        <div>
          <div className="mb-1 flex items-center justify-between text-[11px] text-white/40">
            <span>Paid</span>
            <span>{money(paidSum, collab.currency)} / {money(paySum, collab.currency)}</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
            <div className="h-full rounded-full bg-emerald-400" style={{ width: `${paySum ? (paidSum / paySum) * 100 : 0}%` }} />
          </div>
        </div>
      </div>
    </motion.button>
  );
}

function AddModal({
  open,
  onClose,
  form,
  setForm,
  onSubmit,
  pillars,
}: {
  open: boolean;
  onClose: () => void;
  form: any;
  setForm: (f: any) => void;
  onSubmit: () => void;
  pillars: { id: string; name: string; icon: string }[];
}) {
  return (
    <Modal
      open={open}
      title="Add collaboration"
      onClose={onClose}
      footer={
        <>
          <button className="btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn-primary" onClick={onSubmit}>Create</button>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2">
          <label className="label">Brand</label>
          <input className="input" value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} placeholder="e.g. Gymshark" autoFocus />
        </div>
        <div className="col-span-2">
          <label className="label">Campaign</label>
          <input className="input" value={form.campaign} onChange={(e) => setForm({ ...form, campaign: e.target.value })} placeholder="Optional, e.g. Summer Shred" />
        </div>
        <div>
          <label className="label">Status</label>
          <select className="input" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
            {STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Pillar</label>
          <select className="input" value={form.pillarId} onChange={(e) => setForm({ ...form, pillarId: e.target.value })}>
            <option value="">—</option>
            {pillars.map((p) => <option key={p.id} value={p.id}>{p.icon} {p.name}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Deal value</label>
          <input type="number" className="input" value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} placeholder="0" />
        </div>
        <div>
          <label className="label">Currency</label>
          <input className="input" value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value.toUpperCase() })} />
        </div>
        <div>
          <label className="label">Start date</label>
          <input type="date" className="input" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} />
        </div>
        <div>
          <label className="label">Due date</label>
          <input type="date" className="input" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} />
        </div>
      </div>
    </Modal>
  );
}

function CollabDetail({ collab, onClose }: { collab: Collaboration; onClose: () => void }) {
  const {
    pillars,
    platforms,
    content,
    updateCollab,
    removeCollab,
    addDeliverable,
    updateDeliverable,
    removeDeliverable,
    addPayment,
    updatePayment,
    removePayment,
  } = useStore();

  const meta = statusMeta(collab.status);
  const [newDeliv, setNewDeliv] = useState("");
  const [payDraft, setPayDraft] = useState({ label: "", amount: "", dueDate: "" });

  const set = (patch: Partial<Collaboration>) => updateCollab(collab.id, patch);

  return (
    <Modal
      open
      title={`COL-${collab.number ?? "?"} · ${collab.brand}`}
      onClose={onClose}
      footer={
        <button
          className="btn-ghost border-rose-500/30 text-rose-300 hover:bg-rose-500/10"
          onClick={() => {
            if (confirm(`Delete collaboration with ${collab.brand}?`)) {
              removeCollab(collab.id);
              onClose();
            }
          }}
        >
          <Trash2 size={16} /> Delete
        </button>
      }
    >
      {/* Status + core */}
      <div className="flex flex-wrap items-center gap-2">
        <span className={`chip ${meta.cls}`}>{meta.label}</span>
        <select className="input w-auto !py-1.5 text-xs" value={collab.status} onChange={(e) => set({ status: e.target.value as CollabStatus })}>
          {STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
        </select>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2">
          <label className="label">Campaign</label>
          <input className="input" value={collab.campaign || ""} onChange={(e) => set({ campaign: e.target.value })} placeholder="Campaign name" />
        </div>
        <div>
          <label className="label">Pillar</label>
          <select className="input" value={collab.pillarId || ""} onChange={(e) => set({ pillarId: e.target.value || undefined })}>
            <option value="">—</option>
            {pillars.map((p) => <option key={p.id} value={p.id}>{p.icon} {p.name}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Deal value</label>
          <div className="flex gap-2">
            <input type="number" className="input" value={collab.value || 0} onChange={(e) => set({ value: Number(e.target.value) || 0 })} />
            <input className="input w-20" value={collab.currency} onChange={(e) => set({ currency: e.target.value.toUpperCase() })} />
          </div>
        </div>
        <div>
          <label className="label">Start date</label>
          <input type="date" className="input" value={collab.startDate || ""} onChange={(e) => set({ startDate: e.target.value || undefined })} />
        </div>
        <div>
          <label className="label">Due date</label>
          <input type="date" className="input" value={collab.dueDate || ""} onChange={(e) => set({ dueDate: e.target.value || undefined })} />
        </div>
      </div>

      {/* Contact */}
      <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
        <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-white/40">Contact</div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <input className="input" value={collab.contactName || ""} onChange={(e) => set({ contactName: e.target.value })} placeholder="Name" />
          <div className="relative">
            <Mail size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/30" />
            <input className="input pl-9" value={collab.contactEmail || ""} onChange={(e) => set({ contactEmail: e.target.value })} placeholder="Email" />
          </div>
          <div className="relative">
            <Phone size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/30" />
            <input className="input pl-9" value={collab.contactPhone || ""} onChange={(e) => set({ contactPhone: e.target.value })} placeholder="Phone" />
          </div>
        </div>
      </div>

      {/* Deliverables */}
      <div>
        <div className="mb-2 flex items-center justify-between">
          <span className="text-sm font-semibold text-white">Deliverables</span>
          <span className="text-xs text-white/40">{collab.deliverables.filter((d) => d.status === "done").length}/{collab.deliverables.length} done</span>
        </div>
        <div className="space-y-2">
          {collab.deliverables.map((d) => (
            <DeliverableRow
              key={d.id}
              collabId={collab.id}
              deliverable={d}
              platforms={platforms}
              content={content}
              onCycle={() => updateDeliverable(collab.id, d.id, { status: DELIVERABLE_NEXT[d.status] })}
              onPatch={(patch) => updateDeliverable(collab.id, d.id, patch)}
              onRemove={() => removeDeliverable(collab.id, d.id)}
            />
          ))}
        </div>
        <div className="mt-2 flex items-center gap-2">
          <input
            className="input h-9 !py-1.5"
            value={newDeliv}
            onChange={(e) => setNewDeliv(e.target.value)}
            placeholder="Add deliverable, e.g. 1x Reel"
            onKeyDown={(e) => {
              if (e.key === "Enter" && newDeliv.trim()) {
                addDeliverable(collab.id, { title: newDeliv.trim(), status: "todo" });
                setNewDeliv("");
              }
            }}
          />
          <button
            className="btn-ghost !px-2.5 !py-1.5"
            onClick={() => {
              if (!newDeliv.trim()) return;
              addDeliverable(collab.id, { title: newDeliv.trim(), status: "todo" });
              setNewDeliv("");
            }}
          >
            <Plus size={14} />
          </button>
        </div>
      </div>

      {/* Payments */}
      <div>
        <div className="mb-2 flex items-center justify-between">
          <span className="text-sm font-semibold text-white">Payments</span>
          <span className="text-xs text-white/40">
            {money(collab.payments.filter((p) => p.status === "paid").reduce((s, p) => s + p.amount, 0), collab.currency)} collected
          </span>
        </div>
        <div className="space-y-2">
          {collab.payments.map((p) => (
            <div key={p.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2">
              <input
                className="input h-8 flex-1 !py-1 text-sm"
                value={p.label}
                onChange={(e) => updatePayment(collab.id, p.id, { label: e.target.value })}
              />
              <input
                type="number"
                className="input h-8 w-24 !py-1 text-sm"
                value={p.amount}
                onChange={(e) => updatePayment(collab.id, p.id, { amount: Number(e.target.value) || 0 })}
              />
              <input
                type="date"
                className="input h-8 w-36 !py-1 text-xs"
                value={p.status === "paid" ? p.paidDate || p.dueDate || "" : p.dueDate || ""}
                onChange={(e) =>
                  updatePayment(collab.id, p.id, p.status === "paid" ? { paidDate: e.target.value } : { dueDate: e.target.value })
                }
              />
              <select
                className="input h-8 w-auto !py-1 text-xs"
                value={p.status}
                onChange={(e) => {
                  const status = e.target.value as CollabPaymentStatus;
                  updatePayment(collab.id, p.id, {
                    status,
                    ...(status === "paid" && !p.paidDate ? { paidDate: new Date().toISOString().slice(0, 10) } : {}),
                  });
                }}
              >
                <option value="pending">Pending</option>
                <option value="invoiced">Invoiced</option>
                <option value="paid">Paid</option>
              </select>
              <button className="text-white/30 transition hover:text-rose-400" onClick={() => removePayment(collab.id, p.id)}>
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <input
            className="input h-9 flex-1 !py-1.5 text-sm"
            value={payDraft.label}
            onChange={(e) => setPayDraft({ ...payDraft, label: e.target.value })}
            placeholder="Milestone, e.g. 50% upfront"
          />
          <input
            type="number"
            className="input h-9 w-24 !py-1.5 text-sm"
            value={payDraft.amount}
            onChange={(e) => setPayDraft({ ...payDraft, amount: e.target.value })}
            placeholder="Amount"
          />
          <input
            type="date"
            className="input h-9 w-36 !py-1.5 text-xs"
            value={payDraft.dueDate}
            onChange={(e) => setPayDraft({ ...payDraft, dueDate: e.target.value })}
          />
          <button
            className="btn-ghost !px-2.5 !py-1.5"
            onClick={() => {
              if (!payDraft.label.trim() && !payDraft.amount) return;
              addPayment(collab.id, {
                label: payDraft.label.trim() || "Payment",
                amount: Number(payDraft.amount) || 0,
                currency: collab.currency,
                dueDate: payDraft.dueDate || undefined,
                status: "pending",
              });
              setPayDraft({ label: "", amount: "", dueDate: "" });
            }}
          >
            <Plus size={14} />
          </button>
        </div>
      </div>

      {/* Brief + contract + notes */}
      <div className="grid grid-cols-1 gap-3">
        <div>
          <label className="label">Brief / scope / usage rights</label>
          <textarea className="input min-h-[70px]" value={collab.brief || ""} onChange={(e) => set({ brief: e.target.value })} />
        </div>
        <div className="relative">
          <label className="label">Contract link</label>
          <Link2 size={14} className="pointer-events-none absolute left-3 top-[34px] text-white/30" />
          <input className="input pl-9" value={collab.contractUrl || ""} onChange={(e) => set({ contractUrl: e.target.value })} placeholder="https://" />
          {collab.contractUrl && (
            <a href={collab.contractUrl} target="_blank" rel="noopener noreferrer" className="absolute right-3 top-[34px] text-white/40 hover:text-white">
              <ExternalLink size={15} />
            </a>
          )}
        </div>
        <div>
          <label className="label">Notes</label>
          <textarea className="input min-h-[60px]" value={collab.notes || ""} onChange={(e) => set({ notes: e.target.value })} />
        </div>
      </div>
    </Modal>
  );
}

function DeliverableRow({
  collabId,
  deliverable,
  platforms,
  content,
  onCycle,
  onPatch,
  onRemove,
}: {
  collabId: string;
  deliverable: CollabDeliverable;
  platforms: { id: string; name: string; icon: string; formats: { id: string; name: string }[] }[];
  content: { id: string; title: string; number?: number }[];
  onCycle: () => void;
  onPatch: (patch: Partial<CollabDeliverable>) => void;
  onRemove: () => void;
}) {
  void collabId;
  const d = deliverable;
  const StatusIcon = d.status === "done" ? CheckCircle2 : d.status === "in_progress" ? CircleDot : Circle;
  const statusColor = d.status === "done" ? "text-emerald-400" : d.status === "in_progress" ? "text-violet-300" : "text-white/40";

  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.03] p-2.5">
      <div className="flex items-center gap-2">
        <button onClick={onCycle} className={`shrink-0 ${statusColor}`} title={d.status}>
          <StatusIcon size={18} />
        </button>
        <input
          className={`input h-8 flex-1 !py-1 text-sm ${d.status === "done" ? "line-through opacity-60" : ""}`}
          value={d.title}
          onChange={(e) => onPatch({ title: e.target.value })}
        />
        <button className="text-white/30 transition hover:text-rose-400" onClick={onRemove}>
          <Trash2 size={14} />
        </button>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2 pl-7">
        <select
          className="input h-8 w-auto !py-1 text-xs"
          value={d.platform || ""}
          onChange={(e) => onPatch({ platform: e.target.value || undefined, format: e.target.value ? firstFormatId(platforms as any, e.target.value) : undefined })}
        >
          <option value="">Platform</option>
          {platforms.map((p) => <option key={p.id} value={p.id}>{p.icon} {p.name}</option>)}
        </select>
        {d.platform && (
          <select className="input h-8 w-auto !py-1 text-xs" value={d.format || ""} onChange={(e) => onPatch({ format: e.target.value || undefined })}>
            <option value="">Format</option>
            {(platforms.find((p) => p.id === d.platform)?.formats || []).map((f) => (
              <option key={f.id} value={f.id}>{f.name}</option>
            ))}
          </select>
        )}
        <input
          type="date"
          className="input h-8 w-36 !py-1 text-xs"
          value={d.dueDate || ""}
          onChange={(e) => onPatch({ dueDate: e.target.value || undefined })}
        />
        <select
          className="input h-8 w-auto max-w-[160px] !py-1 text-xs"
          value={d.contentId || ""}
          onChange={(e) => onPatch({ contentId: e.target.value || undefined })}
          title="Link to a content item"
        >
          <option value="">Link content</option>
          {content.map((c) => (
            <option key={c.id} value={c.id}>{c.number ? `CON-${c.number} · ` : ""}{c.title.slice(0, 30)}</option>
          ))}
        </select>
      </div>
    </div>
  );
}
