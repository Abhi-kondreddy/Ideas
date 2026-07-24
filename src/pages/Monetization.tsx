import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Plus,
  Trash2,
  DollarSign,
  Clock,
  TrendingUp,
  CalendarRange,
  Handshake,
  Pencil,
  Radio,
} from "lucide-react";
import Modal from "../components/Modal";
import StatCard from "../components/StatCard";
import { useStore } from "../store/useStore";
import { money, fmt, convertMoney } from "../lib";
import type { IncomeEntry, IncomeSource, IncomeStatus } from "../types";

const SOURCES: { id: IncomeSource; label: string }[] = [
  { id: "sponsorship", label: "Sponsorship / Brand deal" },
  { id: "adsense", label: "Ad revenue (AdSense)" },
  { id: "affiliate", label: "Affiliate" },
  { id: "ugc", label: "UGC / Content service" },
  { id: "product", label: "Product / Merch" },
  { id: "fan", label: "Fan support / Tips" },
  { id: "other", label: "Other" },
];

const sourceLabel = (id: string) => SOURCES.find((s) => s.id === id)?.label || id;
const SOURCE_COLORS = ["#a855f7", "#22d3ee", "#f43f5e", "#34d399", "#fbbf24", "#60a5fa", "#f97316"];

const STATUS_STYLES: Record<IncomeStatus, string> = {
  paid: "border-emerald-400/40 bg-emerald-400/10 text-emerald-300",
  invoiced: "border-sky-400/40 bg-sky-400/10 text-sky-300",
  pending: "border-amber-400/40 bg-amber-400/10 text-amber-300",
};

interface MoneyRow {
  id: string;
  kind: "income" | "collab" | "integration";
  title: string;
  brand?: string;
  source: string;
  amount: number;
  currency: string;
  status: IncomeStatus;
  date: string;
  collabId?: string;
  editable: boolean;
}

const monthKey = (iso: string) => (iso || "").slice(0, 7);
const monthLabel = (key: string) => {
  const [y, m] = key.split("-").map(Number);
  return new Date(y, (m || 1) - 1, 1).toLocaleString(undefined, { month: "short" });
};

export default function Monetization() {
  const { income, collaborations, integrations, pillars, platforms, addIncome, updateIncome, removeIncome } =
    useStore();
  const fxRates = useStore((s) => s.fxRates);
  const setFxRate = useStore((s) => s.setFxRate);

  const primaryCurrency =
    income[0]?.currency || collaborations[0]?.currency || "USD";
  // Convert a row's amount into the primary currency using user FX rates.
  const conv = (amount: number, currency: string) =>
    convertMoney(amount, currency, primaryCurrency, fxRates);
  const [ytRpm, setYtRpm] = useState<number>(() => {
    try {
      const raw = localStorage.getItem("creator-os-yt-rpm");
      const n = Number(raw);
      return Number.isFinite(n) && n > 0 ? n : 2.5;
    } catch {
      return 2.5;
    }
  });
  const [showEstimated, setShowEstimated] = useState<boolean>(() => {
    try {
      return localStorage.getItem("creator-os-show-estimated-income") !== "false";
    } catch {
      return true;
    }
  });

  const setRpm = (v: number) => {
    setYtRpm(v);
    try {
      localStorage.setItem("creator-os-yt-rpm", String(v));
    } catch {
      /* ignore */
    }
  };
  const setEstimatedToggle = (v: boolean) => {
    setShowEstimated(v);
    try {
      localStorage.setItem("creator-os-show-estimated-income", String(v));
    } catch {
      /* ignore */
    }
  };

  const integrationRows = useMemo<MoneyRow[]>(() => {
    if (!showEstimated) return [];
    const today = new Date().toISOString().slice(0, 10);
    return integrations.youtube.map((c) => {
      const views = c.analytics.reduce((s, p) => s + p.views, 0);
      const amount = Number(((views / 1000) * ytRpm).toFixed(2));
      return {
        id: `est-yt-${c.channel.channelId}`,
        kind: "integration",
        title: `YouTube estimate — ${c.channel.title}`,
        brand: c.channel.title,
        source: "adsense",
        amount,
        currency: "USD",
        // Estimates are projections, not money received — never count them as
        // "paid" so they don't inflate real income totals/charts.
        status: "pending" as IncomeStatus,
        date: today,
        editable: false,
      };
    });
  }, [integrations.youtube, ytRpm, showEstimated]);

  // Unify manual income with collaboration payments so money is never missed.
  const rows = useMemo<MoneyRow[]>(() => {
    const manual: MoneyRow[] = income.map((e) => ({
      id: e.id,
      kind: "income",
      title: e.title,
      brand: e.brand,
      source: e.source,
      amount: e.amount,
      currency: e.currency,
      status: e.status,
      date: e.paidDate || e.date,
      collabId: e.collabId,
      editable: true,
    }));
    const collab: MoneyRow[] = [];
    for (const c of collaborations) {
      for (const p of c.payments) {
        collab.push({
          id: `${c.id}:${p.id}`,
          kind: "collab",
          title: `${c.brand} — ${p.label}`,
          brand: c.brand,
          source: "sponsorship",
          amount: p.amount,
          currency: p.currency,
          status: p.status,
          date: p.paidDate || p.dueDate || c.startDate || c.createdAt.slice(0, 10),
          collabId: c.id,
          editable: false,
        });
      }
    }
    return [...manual, ...collab, ...integrationRows].sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  }, [income, collaborations, integrationRows]);

  const now = new Date();
  const curMonth = now.toISOString().slice(0, 7);
  const curYear = String(now.getFullYear());

  const paid = rows.filter((r) => r.status === "paid");
  const totalPaid = paid.reduce((s, r) => s + conv(r.amount, r.currency), 0);
  // Pending = real unpaid income only; estimates are tracked via estimatedTotal.
  const pending = rows
    .filter((r) => r.status !== "paid" && r.kind !== "integration")
    .reduce((s, r) => s + conv(r.amount, r.currency), 0);
  // Currencies present that differ from the base and still need an FX rate.
  const otherCurrencies = Array.from(
    new Set(
      rows
        .filter((r) => r.kind !== "integration" && r.currency && r.currency !== primaryCurrency)
        .map((r) => r.currency)
    )
  );
  const mixedCurrency = otherCurrencies.length > 0;
  const unratedCurrencies = otherCurrencies.filter((c) => !(fxRates[c] > 0));
  const thisMonth = paid
    .filter((r) => monthKey(r.date) === curMonth)
    .reduce((s, r) => s + conv(r.amount, r.currency), 0);
  const thisYear = paid
    .filter((r) => (r.date || "").slice(0, 4) === curYear)
    .reduce((s, r) => s + conv(r.amount, r.currency), 0);
  const estimatedTotal = integrationRows.reduce((s, r) => s + conv(r.amount, r.currency), 0);

  // Last 6 months earned (paid) chart.
  const monthly = useMemo(() => {
    const keys: string[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      keys.push(d.toISOString().slice(0, 7));
    }
    const map: Record<string, number> = {};
    keys.forEach((k) => (map[k] = 0));
    paid.forEach((r) => {
      const k = monthKey(r.date);
      if (k in map) map[k] += conv(r.amount, r.currency);
    });
    return keys.map((k) => ({ month: monthLabel(k), earned: map[k] }));
  }, [paid, now, fxRates, primaryCurrency]);

  // By-source breakdown (paid).
  const bySource = useMemo(() => {
    const map: Record<string, number> = {};
    paid.forEach((r) => (map[r.source] = (map[r.source] || 0) + conv(r.amount, r.currency)));
    return Object.entries(map)
      .map(([source, amount]) => ({ source, label: sourceLabel(source), amount }))
      .sort((a, b) => b.amount - a.amount);
  }, [paid, fxRates, primaryCurrency]);

  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const blank = {
    title: "",
    source: "sponsorship" as IncomeSource,
    brand: "",
    amount: "",
    currency: primaryCurrency,
    status: "pending" as IncomeStatus,
    date: new Date().toISOString().slice(0, 10),
    paidDate: "",
    platform: "",
    pillarId: "",
    collabId: "",
    notes: "",
  };
  const [form, setForm] = useState({ ...blank });

  const openNew = () => {
    setEditId(null);
    setForm({ ...blank, currency: primaryCurrency });
    setOpen(true);
  };
  const openEdit = (e: IncomeEntry) => {
    setEditId(e.id);
    setForm({
      title: e.title,
      source: e.source,
      brand: e.brand || "",
      amount: String(e.amount),
      currency: e.currency,
      status: e.status,
      date: e.date,
      paidDate: e.paidDate || "",
      platform: e.platform || "",
      pillarId: e.pillarId || "",
      collabId: e.collabId || "",
      notes: e.notes || "",
    });
    setOpen(true);
  };

  const submit = () => {
    if (!form.title.trim()) return;
    const payload = {
      title: form.title.trim(),
      source: form.source,
      brand: form.brand.trim() || undefined,
      amount: Number(form.amount) || 0,
      currency: form.currency,
      status: form.status,
      date: form.date,
      paidDate: form.status === "paid" ? form.paidDate || form.date : form.paidDate || undefined,
      platform: form.platform || undefined,
      pillarId: form.pillarId || undefined,
      collabId: form.collabId || undefined,
      notes: form.notes.trim() || undefined,
    };
    if (editId) updateIncome(editId, payload);
    else addIncome(payload);
    setOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">Monetization</h1>
          <p className="mt-1 text-white/50">
            Track every dollar — brand deals, ad revenue, affiliates and more. Collaboration
            payments show up here automatically.
          </p>
        </div>
        <button className="btn-primary" onClick={openNew}>
          <Plus size={16} /> Add income
        </button>
      </div>

      {integrations.youtube.length > 0 && (
        <div className="card flex flex-wrap items-center gap-3">
          <span className="chip border-cyan-400/40 bg-cyan-400/10 text-cyan-200">
            <Radio size={13} /> Integration estimate
          </span>
          <div className="text-sm text-white/60">
            YouTube estimated revenue (last {integrations.rangeDays}d)
          </div>
          <div className="ml-auto flex items-center gap-2">
            <label className="text-xs text-white/40">RPM (USD / 1K views)</label>
            <input
              type="number"
              step="0.1"
              className="input h-8 w-20 !py-1 text-xs"
              value={ytRpm}
              onChange={(e) => setRpm(Math.max(0, Number(e.target.value) || 0))}
            />
            <label className="chip border-white/10 text-white/60">
              <input
                type="checkbox"
                className="h-3.5 w-3.5 accent-violet-500"
                checked={showEstimated}
                onChange={(e) => setEstimatedToggle(e.target.checked)}
              />
              Include in totals
            </label>
            <span className="font-display text-sm font-bold text-cyan-200">
              {money(estimatedTotal, "USD")}
            </span>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Total earned" value={money(totalPaid, primaryCurrency)} sub="all paid income" icon={<DollarSign size={18} />} accent="#34d399" delay={0.02} />
        <StatCard label="Pending" value={money(pending, primaryCurrency)} sub="invoiced or awaited" icon={<Clock size={18} />} accent="#fbbf24" delay={0.06} />
        <StatCard label="This month" value={money(thisMonth, primaryCurrency)} sub={monthLabel(curMonth)} icon={<TrendingUp size={18} />} accent="#a855f7" delay={0.1} />
        <StatCard label="This year" value={money(thisYear, primaryCurrency)} sub={curYear} icon={<CalendarRange size={18} />} accent="#22d3ee" delay={0.14} />
      </div>

      {mixedCurrency && (
        <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3 text-xs text-white/70">
          <div className="mb-2 flex items-center justify-between">
            <span className="font-semibold text-white/80">
              Exchange rates → {primaryCurrency}
            </span>
            {unratedCurrencies.length > 0 && (
              <span className="text-amber-300">
                {unratedCurrencies.length} currency{unratedCurrencies.length > 1 ? "ies" : "y"} using 1:1
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {otherCurrencies.map((c) => (
              <label key={c} className="flex items-center gap-1.5">
                <span className="text-white/50">1 {c} =</span>
                <input
                  type="number"
                  step="0.0001"
                  className="input !w-24 !py-1"
                  value={fxRates[c] ?? ""}
                  placeholder="1.0"
                  onChange={(e) => setFxRate(c, Number(e.target.value) || 0)}
                />
                <span className="text-white/50">{primaryCurrency}</span>
              </label>
            ))}
          </div>
          <div className="mt-2 text-white/40">
            Totals convert every entry into {primaryCurrency} using these rates.
          </div>
        </div>
      )}

      <RateCalculator currency={primaryCurrency} />

      <div className="grid gap-4 lg:grid-cols-3">
        <motion.div className="card lg:col-span-2" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}>
          <h3 className="mb-4 font-display text-lg font-semibold text-white">Earnings — last 6 months</h3>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthly}>
                <XAxis dataKey="month" stroke="#ffffff40" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="#ffffff40" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => fmt(Number(v))} />
                <Tooltip
                  cursor={{ fill: "rgba(255,255,255,0.04)" }}
                  contentStyle={{ background: "#12121f", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 12 }}
                  formatter={(v) => money(Number(v), primaryCurrency)}
                />
                <Bar dataKey="earned" radius={[8, 8, 0, 0]} fill="#a855f7" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

        <motion.div className="card" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
          <h3 className="mb-4 font-display text-lg font-semibold text-white">By source</h3>
          {bySource.length === 0 ? (
            <div className="flex h-52 items-center justify-center text-center text-sm text-white/40">
              No paid income yet.
            </div>
          ) : (
            <>
              <div className="h-40">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={bySource} dataKey="amount" nameKey="label" innerRadius={42} outerRadius={68} paddingAngle={3}>
                      {bySource.map((_, i) => (
                        <Cell key={i} fill={SOURCE_COLORS[i % SOURCE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ background: "#12121f", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 12 }} formatter={(v) => money(Number(v), primaryCurrency)} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-3 space-y-1.5">
                {bySource.map((s, i) => (
                  <div key={s.source} className="flex items-center justify-between text-sm">
                    <span className="flex items-center gap-2 text-white/70">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: SOURCE_COLORS[i % SOURCE_COLORS.length] }} />
                      {s.label}
                    </span>
                    <span className="font-medium text-white">{money(s.amount, primaryCurrency)}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </motion.div>
      </div>

      <motion.div className="card" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
        <h3 className="mb-4 font-display text-lg font-semibold text-white">Income ledger</h3>
        {rows.length === 0 ? (
          <div className="text-sm text-white/40">
            No income yet. Click <b className="text-white/70">Add income</b> to log a deal, or add payments inside a Collaboration.
          </div>
        ) : (
          <div className="space-y-2">
            {rows.map((r) => (
              <div key={r.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white/[0.05] text-emerald-300">
                  {r.kind === "collab" ? <Handshake size={16} /> : r.kind === "integration" ? <Radio size={16} /> : <DollarSign size={16} />}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium text-white">{r.title}</div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-white/40">
                    <span>{sourceLabel(r.source)}</span>
                    {r.brand && r.kind === "income" && <span>· {r.brand}</span>}
                    <span>· {r.date}</span>
                    {r.kind === "collab" && <span className="chip border-white/10 text-white/50">from collab</span>}
                    {r.kind === "integration" && <span className="chip border-cyan-400/30 bg-cyan-500/10 text-cyan-200/80">estimated</span>}
                  </div>
                </div>
                <span className={`chip ${STATUS_STYLES[r.status]}`}>{r.status}</span>
                <span className="w-24 text-right font-display text-sm font-bold text-white">
                  {money(r.amount, r.currency)}
                </span>
                {r.editable ? (
                  <div className="flex items-center gap-1">
                    <button
                      className="text-white/30 transition hover:text-white"
                      onClick={() => {
                        const e = income.find((x) => x.id === r.id);
                        if (e) openEdit(e);
                      }}
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      className="text-white/30 transition hover:text-rose-400"
                      aria-label={`Delete income ${r.title}`}
                      onClick={() => {
                        if (confirm(`Delete "${r.title}"?`)) removeIncome(r.id);
                      }}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                ) : (
                  <span className="w-[38px]" />
                )}
              </div>
            ))}
          </div>
        )}
      </motion.div>

      <Modal
        open={open}
        title={editId ? "Edit income" : "Add income"}
        onClose={() => setOpen(false)}
        footer={
          <>
            <button className="btn-ghost" onClick={() => setOpen(false)}>Cancel</button>
            <button className="btn-primary" onClick={submit}>{editId ? "Save" : "Add"}</button>
          </>
        }
      >
        <div>
          <label className="label">Title</label>
          <input className="input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Gymshark Reel deal" autoFocus />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Source</label>
            <select className="input" value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value as IncomeSource })}>
              {SOURCES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Brand / payer</label>
            <input className="input" value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} placeholder="Optional" />
          </div>
          <div>
            <label className="label">Amount</label>
            <input type="number" className="input" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} placeholder="0" />
          </div>
          <div>
            <label className="label">Currency</label>
            <input className="input" value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value.toUpperCase() })} />
          </div>
          <div>
            <label className="label">Status</label>
            <select className="input" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as IncomeStatus })}>
              <option value="pending">Pending</option>
              <option value="invoiced">Invoiced</option>
              <option value="paid">Paid</option>
            </select>
          </div>
          <div>
            <label className="label">{form.status === "paid" ? "Date received" : "Due date"}</label>
            <input type="date" className="input" value={form.status === "paid" ? form.paidDate || form.date : form.date} onChange={(e) => setForm({ ...form, ...(form.status === "paid" ? { paidDate: e.target.value } : { date: e.target.value }) })} />
          </div>
          <div>
            <label className="label">Platform</label>
            <select className="input" value={form.platform} onChange={(e) => setForm({ ...form, platform: e.target.value })}>
              <option value="">—</option>
              {platforms.map((p) => <option key={p.id} value={p.id}>{p.icon} {p.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Pillar</label>
            <select className="input" value={form.pillarId} onChange={(e) => setForm({ ...form, pillarId: e.target.value })}>
              <option value="">—</option>
              {pillars.map((p) => <option key={p.id} value={p.id}>{p.icon} {p.name}</option>)}
            </select>
          </div>
        </div>
        {collaborations.length > 0 && (
          <div>
            <label className="label">Link to collaboration</label>
            <select className="input" value={form.collabId} onChange={(e) => setForm({ ...form, collabId: e.target.value })}>
              <option value="">—</option>
              {collaborations.map((c) => <option key={c.id} value={c.id}>{c.brand}{c.campaign ? ` — ${c.campaign}` : ""}</option>)}
            </select>
          </div>
        )}
        <div>
          <label className="label">Notes</label>
          <textarea className="input min-h-[70px]" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
        </div>
      </Modal>
    </div>
  );
}

// Rough sponsorship rate estimator: typical branded-video pricing runs on a
// per-1000-views CPM. This gives a defensible range to quote brands.
function RateCalculator({ currency }: { currency: string }) {
  const [views, setViews] = useState("");
  const [cpmLow, setCpmLow] = useState("15");
  const [cpmHigh, setCpmHigh] = useState("30");
  const v = Number(views) || 0;
  const low = (v / 1000) * (Number(cpmLow) || 0);
  const high = (v / 1000) * (Number(cpmHigh) || 0);
  return (
    <div className="card">
      <h3 className="mb-1 font-display text-base font-semibold text-white">Sponsorship rate calculator</h3>
      <p className="mb-3 text-xs text-white/45">
        Estimate a fair branded-content price from your average views and a CPM range.
      </p>
      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label className="label">Avg views / video</label>
          <input
            type="number"
            className="input"
            value={views}
            onChange={(e) => setViews(e.target.value)}
            placeholder="e.g. 20000"
          />
        </div>
        <div>
          <label className="label">CPM low</label>
          <input type="number" className="input" value={cpmLow} onChange={(e) => setCpmLow(e.target.value)} />
        </div>
        <div>
          <label className="label">CPM high</label>
          <input type="number" className="input" value={cpmHigh} onChange={(e) => setCpmHigh(e.target.value)} />
        </div>
      </div>
      {v > 0 && (
        <div className="mt-3 flex items-baseline gap-2">
          <span className="text-xs text-white/45">Suggested range:</span>
          <span className="font-display text-xl font-bold text-white">
            {money(low, currency)} – {money(high, currency)}
          </span>
          <span className="text-xs text-white/45">per sponsored video</span>
        </div>
      )}
    </div>
  );
}
