import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { motion, Reorder } from "framer-motion";
import {
  Plane,
  Plus,
  Trash2,
  X,
  ArrowLeft,
  MapPin,
  Map as MapIcon,
  Users,
  Download,
  Upload,
  Copy,
  Luggage,
  Wallet,
  ListChecks,
  StickyNote,
  CalendarDays,
  Hotel,
  Car,
  Train,
  Bus,
  Ticket,
  AlertTriangle,
  ExternalLink,
  Loader2,
  FileDown,
  GripVertical,
  Shuffle,
  ArrowUp,
  ArrowDown,
  Expand,
  Save,
} from "lucide-react";
import {
  DndContext,
  PointerSensor,
  useSensor,
  useSensors,
  useDroppable,
  closestCorners,
  type DragEndEvent,
} from "@dnd-kit/core";
import { SortableContext, useSortable, arrayMove, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import Modal from "../components/Modal";
import LocationSearch from "../components/LocationSearch";
import DestinationIntel from "../components/DestinationIntel";
import TripMap from "../components/TripMap";
import TripPrint from "../components/TripPrint";
import ContentDetailModal from "../components/ContentDetailModal";
import "../print.css";
import { useStore } from "../store/useStore";
import { tripVideoSummary, buildTripShotSchedule, formatRuntime } from "../lib";
import { printDocument } from "../print";
import { buildDestinationSnapshot, flagEmoji, type PlaceResult } from "../services/geo";
import type {
  Trip,
  TripStatus,
  ItineraryItem,
  ItineraryType,
  Booking,
  BookingKind,
  BookingStatus,
  PackingItem,
  Expense,
  DestinationSnapshot,
  ContentItem,
  ContentStatus,
  ContentPriority,
} from "../types";

const uid = () => Math.random().toString(36).slice(2, 10);
const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (d: Date, n: number) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};
const parseYmd = (s: string) => new Date(`${s}T00:00:00`);
const money = (n: number, cur = "USD") => {
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency: cur, maximumFractionDigits: 0 }).format(n);
  } catch {
    return `${cur} ${Math.round(n)}`;
  }
};
const fmtDate = (s?: string) =>
  s ? parseYmd(s).toLocaleDateString("default", { month: "short", day: "numeric" }) : "—";

const STATUS_META: Record<TripStatus, { label: string; color: string }> = {
  planning: { label: "Planning", color: "#a855f7" },
  booked: { label: "Booked", color: "#22d3ee" },
  ongoing: { label: "Ongoing", color: "#34d399" },
  completed: { label: "Completed", color: "#64748b" },
  abandoned: { label: "Abandoned", color: "#fb7185" },
};

const ITIN_META: Record<ItineraryType, { label: string; icon: string; color: string }> = {
  activity: { label: "Activity", icon: "🎟️", color: "#a855f7" },
  food: { label: "Food", icon: "🍽️", color: "#fbbf24" },
  transport: { label: "Transport", icon: "🚕", color: "#22d3ee" },
  stay: { label: "Stay", icon: "🏨", color: "#34d399" },
  other: { label: "Other", icon: "📌", color: "#94a3b8" },
};

const BOOKING_META: Record<BookingKind, { label: string; Icon: typeof Hotel }> = {
  flight: { label: "Flight", Icon: Plane },
  train: { label: "Train", Icon: Train },
  bus: { label: "Bus", Icon: Bus },
  car: { label: "Car", Icon: Car },
  hotel: { label: "Hotel / Stay", Icon: Hotel },
  other: { label: "Other", Icon: Ticket },
};

const PACKING_PRESETS: Record<string, { label: string; category: string }[]> = {
  Essentials: [
    { label: "Passport", category: "Documents" },
    { label: "Wallet & cards", category: "Documents" },
    { label: "Phone + charger", category: "Tech" },
    { label: "Toothbrush", category: "Toiletries" },
    { label: "Medications", category: "Health" },
  ],
  Beach: [
    { label: "Swimwear", category: "Clothes" },
    { label: "Sunscreen", category: "Health" },
    { label: "Sunglasses", category: "Clothes" },
    { label: "Flip-flops", category: "Clothes" },
  ],
  Business: [
    { label: "Laptop", category: "Tech" },
    { label: "Formal outfit", category: "Clothes" },
    { label: "Notebook", category: "Work" },
  ],
  Hiking: [
    { label: "Hiking boots", category: "Clothes" },
    { label: "Water bottle", category: "Gear" },
    { label: "Rain jacket", category: "Clothes" },
  ],
};

type TripDay = { index: number; date?: string };
// Day slots are driven by the day count (trip.days), falling back to the date
// span or the furthest itinerary item — so days exist even without dates set.
const tripDaysList = (t: Trip): TripDay[] => {
  const span =
    t.startDate && t.endDate
      ? Math.max(1, Math.round((parseYmd(t.endDate).getTime() - parseYmd(t.startDate).getTime()) / 86400000) + 1)
      : 0;
  const maxIdx = t.itinerary.reduce((m, it) => Math.max(m, it.dayIndex || 0), 0);
  // Day count is primary; fall back to the date span only when days is unset.
  const base = typeof t.days === "number" ? t.days : span;
  const count = Math.min(400, Math.max(base, maxIdx));
  const out: TripDay[] = [];
  for (let i = 1; i <= count; i++) {
    out.push({ index: i, date: t.startDate ? ymd(addDays(parseYmd(t.startDate), i - 1)) : undefined });
  }
  return out;
};

const tripBucket = (t: Trip): "ongoing" | "upcoming" | "past" => {
  // Status should drive grouping first; date ranges are a fallback.
  if (t.status === "ongoing") return "ongoing";
  if (t.status === "completed" || t.status === "abandoned") return "past";
  if (t.status === "planning" || t.status === "booked") return "upcoming";

  const today = ymd(new Date());
  if (t.startDate && t.endDate && t.startDate <= today && today <= t.endDate) return "ongoing";
  if (t.endDate && t.endDate < today) return "past";
  return "upcoming";
};

export default function Trips() {
  const trips = useStore((s) => s.trips);
  const addTrip = useStore((s) => s.addTrip);
  const importTrip = useStore((s) => s.importTrip);
  const removeTrip = useStore((s) => s.removeTrip);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const selected = trips.find((t) => t.id === selectedId) || null;

  if (selected) {
    return <TripDetail trip={selected} onBack={() => setSelectedId(null)} />;
  }

  const groups: { key: string; label: string; items: Trip[] }[] = [
    { key: "ongoing", label: "Ongoing", items: [] },
    { key: "upcoming", label: "Upcoming", items: [] },
    { key: "past", label: "Past", items: [] },
  ];
  for (const t of trips) groups.find((g) => g.key === tripBucket(t))!.items.push(t);
  groups.forEach((g) =>
    g.items.sort((a, b) => (a.startDate || "9999").localeCompare(b.startDate || "9999"))
  );

  const onImport = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const id = importTrip(JSON.parse(String(reader.result)));
        if (id) setSelectedId(id);
        else alert("That file is not a valid trip.");
      } catch {
        alert("Could not read that trip file.");
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 font-display text-3xl font-bold text-white">
            <Plane className="text-cyan-300" /> Trip Plan
          </h1>
          <p className="mt-1 text-white/50">Plan destinations, itinerary, bookings, packing, and budget.</p>
        </div>
        <div className="flex items-center gap-2">
          <input
            id="trip-import"
            type="file"
            accept="application/json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onImport(f);
              e.target.value = "";
            }}
          />
          <button className="btn-ghost" onClick={() => document.getElementById("trip-import")?.click()}>
            <Upload size={16} /> Import trip
          </button>
          <button className="btn-primary" onClick={() => setCreateOpen(true)}>
            <Plus size={16} /> New Trip
          </button>
        </div>
      </div>

      {trips.length === 0 && (
        <div className="card flex flex-col items-center gap-3 py-14 text-center text-white/40">
          <Plane size={30} />
          <p className="text-sm">No trips yet. Plan your first adventure.</p>
          <button className="btn-primary" onClick={() => setCreateOpen(true)}>
            <Plus size={16} /> New Trip
          </button>
        </div>
      )}

      {groups.map((g) =>
        g.items.length === 0 ? null : (
          <div key={g.key}>
            <h2 className="mb-3 font-display text-sm font-semibold uppercase tracking-wider text-white/50">
              {g.label} <span className="text-white/30">· {g.items.length}</span>
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {g.items.map((t) => (
                <TripCard
                  key={t.id}
                  trip={t}
                  onOpen={() => setSelectedId(t.id)}
                  onDelete={() => {
                    if (confirm(`Delete trip "${t.title}"?`)) {
                      removeTrip(t.id);
                      if (selectedId === t.id) setSelectedId(null);
                    }
                  }}
                />
              ))}
            </div>
          </div>
        )
      )}

      <CreateTripModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreate={(payload) => {
          const id = addTrip(payload);
          setCreateOpen(false);
          setSelectedId(id);
        }}
      />
    </div>
  );
}

function TripCard({
  trip,
  onOpen,
  onDelete,
}: {
  trip: Trip;
  onOpen: () => void;
  onDelete: () => void;
}) {
  const packed = trip.packing.filter((p) => p.packed).length;
  const packPct = trip.packing.length ? Math.round((packed / trip.packing.length) * 100) : 0;
  const spent =
    trip.budget.expenses.reduce((s, e) => s + e.amount, 0) +
    trip.bookings.reduce((s, b) => s + (b.cost || 0), 0);
  const plannedForPct =
    trip.budget.lines.reduce((s, l) => s + (l.planned || 0), 0) || trip.budget.plannedTotal;
  const budgetPct = plannedForPct ? Math.round((spent / plannedForPct) * 100) : 0;
  const status = STATUS_META[trip.status];
  const today = ymd(new Date());
  const countdown =
    trip.startDate && trip.startDate > today
      ? Math.ceil((parseYmd(trip.startDate).getTime() - Date.now()) / 86400000)
      : null;
  const spanDays =
    trip.startDate && trip.endDate
      ? Math.max(
          1,
          Math.round(
            (parseYmd(trip.endDate).getTime() - parseYmd(trip.startDate).getTime()) / 86400000
          ) + 1
        )
      : 0;
  const dayCount = Math.max(
    typeof trip.days === "number" ? trip.days : 0,
    spanDays,
    trip.itinerary.reduce((m, it) => Math.max(m, it.dayIndex || 0), 0)
  );
  const plannedBudget = trip.budget.lines.reduce((s, l) => s + (l.planned || 0), 0) || trip.budget.plannedTotal;

  return (
    <motion.button
      layout
      onClick={onOpen}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="card glass-hover overflow-hidden text-left"
      style={{ borderTop: `3px solid ${trip.color || status.color}` }}
    >
      <div className="mb-2 flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-2xl">{trip.emoji || "✈️"}</span>
          <div>
            <div className="font-display text-base font-semibold text-white">{trip.title}</div>
            <div className="text-xs text-white/45">
              {fmtDate(trip.startDate)} – {fmtDate(trip.endDate)}
            </div>
          </div>
        </div>
        <div className="flex items-start gap-1.5">
          <span
            className="chip shrink-0"
            style={{ borderColor: `${status.color}55`, background: `${status.color}18`, color: status.color }}
          >
            {status.label}
          </span>
          <button
            className="rounded-md p-1 text-white/35 transition hover:bg-white/10 hover:text-rose-400"
            title="Delete trip"
            onClick={(e) => {
              e.stopPropagation();
              onDelete();
            }}
          >
            <Trash2 size={14} />
          </button>
        </div>
      </div>

      <div className="mb-3 flex flex-wrap gap-1">
        {trip.destinations.slice(0, 4).map((d, i) => (
          <span key={i} className="chip border-white/10 text-white/60">
            {flagEmoji(d.snapshot.location.countryCode)} {d.snapshot.location.name}
          </span>
        ))}
        {trip.destinations.length === 0 && (
          <span className="text-xs text-white/30">No destinations yet</span>
        )}
      </div>

      {countdown !== null && (
        <div className="mb-2 text-xs font-medium text-cyan-300">in {countdown} day{countdown === 1 ? "" : "s"}</div>
      )}

      <div className="mb-2.5 flex items-center justify-between text-xs text-white/50">
        <span>{dayCount > 0 ? `${dayCount} day${dayCount === 1 ? "" : "s"}` : "Dates flexible"}</span>
        <span>
          Budget {plannedBudget > 0 ? money(plannedBudget, trip.currency) : "—"}
        </span>
      </div>

      <div className="space-y-1.5">
        <MiniBar label="Packing" pct={packPct} />
        <MiniBar label="Budget" pct={budgetPct} warn={budgetPct > 100} />
      </div>
    </motion.button>
  );
}

function MiniBar({ label, pct, warn }: { label: string; pct: number; warn?: boolean }) {
  return (
    <div>
      <div className="mb-0.5 flex justify-between text-[10px] text-white/40">
        <span>{label}</span>
        <span className={warn ? "text-rose-300" : ""}>{pct}%</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
        <div
          className="h-full rounded-full"
          style={{
            width: `${Math.min(100, pct)}%`,
            background: warn ? "#f43f5e" : "linear-gradient(to right, #a855f7, #22d3ee)",
          }}
        />
      </div>
    </div>
  );
}

function CreateTripModal({
  open,
  onClose,
  onCreate,
}: {
  open: boolean;
  onClose: () => void;
  onCreate: (p: { title: string } & Partial<Trip>) => void;
}) {
  const [title, setTitle] = useState("");
  const [emoji, setEmoji] = useState("✈️");
  const [days, setDays] = useState("");
  const [currency, setCurrency] = useState("USD");

  const submit = () => {
    if (!title.trim()) return;
    const n = Math.max(1, Math.min(365, Math.floor(Number(days)) || 1));
    onCreate({
      title: title.trim(),
      emoji,
      days: n,
      currency: currency.trim().toUpperCase() || "USD",
    });
    setTitle("");
    setDays("");
  };

  return (
    <Modal
      open={open}
      title="New Trip"
      onClose={onClose}
      footer={
        <>
          <button className="btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn-primary" onClick={submit}>Create Trip</button>
        </>
      }
    >
      <div>
        <label className="label">Trip name</label>
        <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Bali Content Trip" autoFocus />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label">Emoji</label>
          <div className="flex flex-wrap gap-1">
            {["✈️", "🏝️", "🏔️", "🗺️", "🏙️", "🎒", "🚗", "🌍"].map((em) => (
              <button
                key={em}
                onClick={() => setEmoji(em)}
                className={`h-9 w-9 rounded-lg text-lg transition ${emoji === em ? "bg-white/15" : "bg-white/[0.03] hover:bg-white/10"}`}
              >
                {em}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label className="label">Currency</label>
          <input className="input" value={currency} onChange={(e) => setCurrency(e.target.value)} placeholder="USD" />
        </div>
        <div>
          <label className="label">How many days?</label>
          <input
            type="number"
            min={1}
            max={365}
            className="input"
            value={days}
            onChange={(e) => setDays(e.target.value)}
            placeholder="e.g. 5"
          />
        </div>
      </div>
      <p className="mt-1 text-xs text-white/40">
        Plan your itinerary by day now — you can add exact dates later and they'll snap to this length.
      </p>
    </Modal>
  );
}

// ============================= DETAIL =============================
const TABS = [
  { id: "overview", label: "Overview", Icon: MapPin },
  { id: "map", label: "Map", Icon: MapIcon },
  { id: "itinerary", label: "Itinerary", Icon: CalendarDays },
  { id: "bookings", label: "Bookings", Icon: Ticket },
  { id: "packing", label: "Packing", Icon: Luggage },
  { id: "budget", label: "Budget", Icon: Wallet },
  { id: "planned-videos", label: "Planned Videos", Icon: ListChecks },
  { id: "notes", label: "Notes", Icon: StickyNote },
] as const;
type TabId = (typeof TABS)[number]["id"];

function TripDetail({ trip, onBack }: { trip: Trip; onBack: () => void }) {
  const updateTrip = useStore((s) => s.updateTrip);
  const content = useStore((s) => s.content);
  const pillars = useStore((s) => s.pillars);
  const platforms = useStore((s) => s.platforms);
  const addContent = useStore((s) => s.addContent);
  const updateContent = useStore((s) => s.updateContent);
  const removeTrip = useStore((s) => s.removeTrip);
  const duplicateTrip = useStore((s) => s.duplicateTrip);
  const exportTrip = useStore((s) => s.exportTrip);
  const [tab, setTab] = useState<TabId>("overview");

  const patch = (p: Partial<Trip>) => updateTrip(trip.id, p);
  const status = STATUS_META[trip.status];

  // Print the polished TripPrint document to PDF. Naming the document controls
  // the browser's default "Save as PDF" filename; we restore it afterwards.
  const exportPdf = () => {
    const prev = document.title;
    const safe = trip.title.trim() || "Trip";
    document.title = `${safe} — Trip Plan`;
    printDocument("printing-trip", () => {
      document.title = prev;
    });
  };

  const spanDays = (s?: string, e?: string) =>
    s && e ? Math.max(1, Math.round((parseYmd(e).getTime() - parseYmd(s).getTime()) / 86400000) + 1) : 0;
  const maxItinIdx = trip.itinerary.reduce((m, it) => Math.max(m, it.dayIndex || 0), 0);
  const span = spanDays(trip.startDate, trip.endDate);
  // Day count is the source of truth; it never hides existing itinerary items.
  const baseDays = typeof trip.days === "number" ? trip.days : span;
  const dayCount = Math.max(baseDays, maxItinIdx);
  const dateMismatch = !!trip.startDate && !!trip.endDate && span !== dayCount;

  // Days and dates are independent. Editing the day count never rewrites dates
  // (you add those later). Picking a start date snaps the end so the selected
  // range matches the day count; editing the end date updates the day count.
  const setDays = (raw: number) => patch({ days: Math.max(1, Math.min(365, Math.floor(raw) || 1)) });
  const setStart = (v: string) => {
    if (!v) return patch({ startDate: undefined });
    const n = dayCount || 1;
    patch({ startDate: v, endDate: ymd(addDays(parseYmd(v), n - 1)) });
  };
  const setEnd = (v: string) => {
    if (!v) return patch({ endDate: undefined });
    patch({ endDate: v, days: spanDays(trip.startDate, v) || trip.days });
  };

  const today = ymd(new Date());
  const daysLeft =
    trip.startDate && trip.startDate > today
      ? Math.ceil((parseYmd(trip.startDate).getTime() - Date.now()) / 86400000)
      : trip.endDate && trip.endDate >= today
      ? Math.max(0, Math.ceil((parseYmd(trip.endDate).getTime() - Date.now()) / 86400000))
      : 0;
  const linkedVideos = content.filter((c) => c.tripId === trip.id);
  const pendingVideos = linkedVideos.filter((c) => c.status !== "posted").length;
  const pendingBookings = trip.bookings.filter((b) => b.status !== "paid").length;
  const plannedBudget = trip.budget.lines.reduce((s, l) => s + (l.planned || 0), 0) || trip.budget.plannedTotal;
  const spentBudget =
    trip.budget.expenses.reduce((s, e) => s + e.amount, 0) +
    trip.bookings.reduce((s, b) => s + (b.cost || 0), 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button className="btn-ghost !px-3" onClick={onBack}>
          <ArrowLeft size={16} /> All trips
        </button>
        <div className="flex flex-wrap items-center gap-2">
          <button className="btn-primary !py-1.5 !text-xs" onClick={exportPdf}>
            <FileDown size={15} /> Export PDF
          </button>
          <button className="btn-ghost !px-2.5" title="Export trip data (.json backup)" onClick={() => exportTrip(trip.id)}>
            <Download size={16} />
          </button>
          <button className="btn-ghost !px-2.5" title="Duplicate trip" onClick={() => duplicateTrip(trip.id)}>
            <Copy size={16} />
          </button>
          <button
            className="btn-ghost !px-2.5 text-rose-300"
            title="Delete trip"
            onClick={() => {
              if (confirm(`Delete trip "${trip.title}"?`)) {
                removeTrip(trip.id);
                onBack();
              }
            }}
          >
            <Trash2 size={16} />
          </button>
        </div>
      </div>

      <div className="card" style={{ borderTop: `3px solid ${trip.color || status.color}` }}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="text-3xl">{trip.emoji || "✈️"}</span>
            <div>
              <input
                className="w-full bg-transparent font-display text-2xl font-bold text-white outline-none"
                value={trip.title}
                onChange={(e) => patch({ title: e.target.value })}
              />
              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-white/50">
                <span className="inline-flex items-center gap-1">
                  <input
                    type="number"
                    min={1}
                    max={365}
                    className="w-14 rounded bg-white/[0.04] px-1.5 py-0.5 text-white/70 outline-none"
                    value={dayCount || ""}
                    placeholder="0"
                    onChange={(e) => setDays(Number(e.target.value))}
                  />
                  <span>{dayCount === 1 ? "day" : "days"}</span>
                </span>
                <span className="mx-0.5 text-white/25">·</span>
                <input
                  type="date"
                  className="rounded bg-white/[0.04] px-1.5 py-0.5 text-white/70 outline-none"
                  value={trip.startDate || ""}
                  onChange={(e) => setStart(e.target.value)}
                />
                <span>→</span>
                <input
                  type="date"
                  className="rounded bg-white/[0.04] px-1.5 py-0.5 text-white/70 outline-none"
                  value={trip.endDate || ""}
                  onChange={(e) => setEnd(e.target.value)}
                />
                {dateMismatch && (
                  <span className="text-amber-400/80">
                    selected dates span {span}d, plan is {dayCount}d — for {dayCount} days your trip ends at{" "}
                    {trip.startDate ? ymd(addDays(parseYmd(trip.startDate), Math.max(1, dayCount) - 1)) : "—"}
                  </span>
                )}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <select
              className="input w-auto"
              value={trip.status}
              onChange={(e) => patch({ status: e.target.value as TripStatus })}
            >
              {(Object.keys(STATUS_META) as TripStatus[]).map((s) => (
                <option key={s} value={s}>{STATUS_META[s].label}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
        <MetricCard label="Days Left" value={`${daysLeft}`} hint={trip.status === "completed" ? "Trip completed" : "Until end/start"} />
        <MetricCard
          label="Destinations"
          value={`${trip.destinations.length}`}
          hint={trip.destinations.length ? "Stops planned" : "Add your first stop"}
        />
        <MetricCard
          label="Planned Videos"
          value={`${linkedVideos.length}`}
          hint={`${pendingVideos} pending`}
        />
        <MetricCard
          label="Bookings"
          value={`${trip.bookings.length}`}
          hint={`${pendingBookings} pending`}
        />
        <MetricCard
          label="Budget Planned"
          value={plannedBudget > 0 ? money(plannedBudget, trip.currency) : "—"}
          hint={trip.currency}
        />
        <MetricCard
          label="Budget Spent"
          value={spentBudget > 0 ? money(spentBudget, trip.currency) : "—"}
          hint={plannedBudget > 0 ? `${Math.max(0, Math.round((spentBudget / plannedBudget) * 100))}% used` : "No budget set"}
        />
      </div>

      <div className="flex flex-wrap gap-1 rounded-xl border border-white/10 bg-white/[0.03] p-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
              tab === t.id ? "bg-gradient-to-r from-fuchsia-500/30 to-cyan-400/20 text-white" : "text-white/55 hover:text-white"
            }`}
          >
            <t.Icon size={15} /> {t.label}
          </button>
        ))}
      </div>

      {tab === "overview" && <OverviewTab trip={trip} patch={patch} />}
      {tab === "planned-videos" && (
        <PlannedVideosTab
          trip={trip}
          content={content}
          pillars={pillars}
          platforms={platforms}
          addContent={addContent}
          updateContent={updateContent}
        />
      )}
      {tab === "map" && <TripMap trip={trip} />}
      {tab === "itinerary" && <ItineraryTab trip={trip} patch={patch} />}
      {tab === "bookings" && <BookingsTab trip={trip} patch={patch} />}
      {tab === "packing" && <PackingTab trip={trip} patch={patch} />}
      {tab === "budget" && <BudgetTab trip={trip} patch={patch} />}
      {tab === "notes" && <NotesTab trip={trip} patch={patch} />}

      {createPortal(<TripPrint trip={trip} content={content} />, document.body)}
    </div>
  );
}

function MetricCard({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
      <div className="text-[11px] uppercase tracking-wider text-white/40">{label}</div>
      <div className="mt-1 font-display text-lg font-semibold text-white">{value}</div>
      <div className="mt-0.5 text-xs text-white/40">{hint}</div>
    </div>
  );
}

// ---------------- Overview ----------------
function OverviewTab({ trip, patch }: { trip: Trip; patch: (p: Partial<Trip>) => void }) {
  const savedPlaces = useStore((s) => s.savedPlaces);
  const addSavedPlace = useStore((s) => s.addSavedPlace);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState<DestinationSnapshot | null>(null);
  const [intelOpen, setIntelOpen] = useState(false);
  const [travelerDraft, setTravelerDraft] = useState("");
  const [plannerOpen, setPlannerOpen] = useState(false);
  const [draftDestinations, setDraftDestinations] = useState(trip.destinations);
  const [plannerLoading, setPlannerLoading] = useState(false);

  useEffect(() => {
    if (!plannerOpen) setDraftDestinations(trip.destinations);
  }, [trip.destinations, plannerOpen]);

  const addDestination = async (place: PlaceResult) => {
    setLoading(true);
    try {
      const snap = await buildDestinationSnapshot(place);
      addSavedPlace(snap);
      patch({ destinations: [...trip.destinations, { snapshot: snap }] });
      setActive(snap);
      setIntelOpen(true);
    } finally {
      setLoading(false);
    }
  };
  const addFromLibrary = (snap: DestinationSnapshot) => {
    if (trip.destinations.some((d) => d.snapshot.location.name === snap.location.name)) return;
    patch({ destinations: [...trip.destinations, { snapshot: snap }] });
  };
  const removeDestination = (idx: number) =>
    patch({ destinations: trip.destinations.filter((_, i) => i !== idx) });
  const moveDestination = (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= trip.destinations.length) return;
    const next = [...trip.destinations];
    [next[idx], next[nextIdx]] = [next[nextIdx], next[idx]];
    patch({ destinations: next });
  };
  const shuffleDestinations = () => {
    if (trip.destinations.length < 2) return;
    const next = [...trip.destinations];
    for (let i = next.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [next[i], next[j]] = [next[j], next[i]];
    }
    patch({ destinations: next });
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card">
          <h3 className="mb-3 font-display text-base font-semibold text-white">Add a destination</h3>
          <LocationSearch onSelect={addDestination} placeholder="Search a city or place..." />
          {loading && (
            <div className="mt-4 flex items-center gap-2 text-sm text-white/50">
              <Loader2 className="animate-spin" size={16} /> Gathering destination intel...
            </div>
          )}
          {savedPlaces.length > 0 && (
            <div className="mt-4">
              <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-white/40">Saved places</div>
              <div className="flex flex-wrap gap-1.5">
                {savedPlaces.map((sp, i) => (
                  <button
                    key={i}
                    onClick={() => addFromLibrary(sp)}
                    className="chip border-white/10 text-white/60 transition hover:border-white/30 hover:text-white"
                  >
                    {flagEmoji(sp.location.countryCode)} {sp.location.name}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="card">
          <h3 className="mb-3 flex items-center gap-2 font-display text-base font-semibold text-white">
            <Users size={16} /> Travelers
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {trip.travelers.map((t, i) => (
              <span key={i} className="chip border-white/10 bg-white/[0.04] text-white/70">
                {t}
                <button
                  className="text-white/30 hover:text-rose-400"
                  onClick={() => patch({ travelers: trip.travelers.filter((_, j) => j !== i) })}
                >
                  <X size={12} />
                </button>
              </span>
            ))}
          </div>
          <div className="mt-2 flex gap-2">
            <input
              className="input"
              value={travelerDraft}
              onChange={(e) => setTravelerDraft(e.target.value)}
              placeholder="Add a traveler"
              onKeyDown={(e) => {
                if (e.key === "Enter" && travelerDraft.trim()) {
                  patch({ travelers: [...trip.travelers, travelerDraft.trim()] });
                  setTravelerDraft("");
                }
              }}
            />
            <button
              className="btn-ghost"
              onClick={() => {
                if (!travelerDraft.trim()) return;
                patch({ travelers: [...trip.travelers, travelerDraft.trim()] });
                setTravelerDraft("");
              }}
            >
              <Plus size={16} />
            </button>
          </div>
          <div className="mt-4">
            <label className="label">Trip summary</label>
            <textarea
              className="input min-h-[70px]"
              value={trip.notes || ""}
              onChange={(e) => patch({ notes: e.target.value })}
              placeholder="What's this trip about?"
            />
          </div>
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-display text-base font-semibold text-white">
            Destinations <span className="text-white/40">({trip.destinations.length})</span>
          </h3>
          <div className="flex items-center gap-2">
            <button
              className="btn-ghost !px-2.5 !py-1.5"
              onClick={() => {
                setDraftDestinations(trip.destinations);
                setPlannerOpen(true);
              }}
              title="Open full-screen destination planner"
            >
              <Expand size={14} />
            </button>
            <button
              className="btn-ghost !py-1.5 !text-xs"
              onClick={shuffleDestinations}
              title="Shuffle destination order"
              disabled={trip.destinations.length < 2}
            >
              <Shuffle size={14} /> Shuffle route
            </button>
          </div>
        </div>
        <div className="text-xs text-white/45">
          Drag to reorder (or use arrows). Map route follows this order.
        </div>
        {trip.destinations.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/10 p-3 text-sm text-white/40">
            Add destinations above, then you can reorder or shuffle them here.
          </div>
        ) : (
          <Reorder.Group
            axis="y"
            values={trip.destinations}
            onReorder={(next) => patch({ destinations: next })}
            className="space-y-2"
          >
            {trip.destinations.map((d, i) => (
              <Reorder.Item
                key={`${d.snapshot.location.name}-${d.snapshot.location.countryCode}-${d.snapshot.fetchedAt}`}
                value={d}
                className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-2.5 py-2"
              >
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-white/[0.08] text-[11px] font-bold text-white/70">
                  {i + 1}
                </span>
                <button className="text-white/35 hover:text-white/70" title="Drag to reorder">
                  <GripVertical size={15} />
                </button>
                <button
                  className="flex-1 truncate text-left text-sm text-white/80"
                  onClick={() => {
                    setActive(d.snapshot);
                    setIntelOpen(true);
                  }}
                >
                  {flagEmoji(d.snapshot.location.countryCode)} {d.snapshot.location.name}
                </button>
                <div className="flex items-center gap-1">
                  <button
                    className="rounded-md border border-white/10 bg-white/[0.03] p-1 text-white/50 transition hover:text-white disabled:opacity-30"
                    title="Move up"
                    disabled={i === 0}
                    onClick={() => moveDestination(i, -1)}
                  >
                    <ArrowUp size={12} />
                  </button>
                  <button
                    className="rounded-md border border-white/10 bg-white/[0.03] p-1 text-white/50 transition hover:text-white disabled:opacity-30"
                    title="Move down"
                    disabled={i === trip.destinations.length - 1}
                    onClick={() => moveDestination(i, 1)}
                  >
                    <ArrowDown size={12} />
                  </button>
                </div>
                <button className="text-white/30 hover:text-rose-400" onClick={() => removeDestination(i)}>
                  <X size={14} />
                </button>
              </Reorder.Item>
            ))}
          </Reorder.Group>
        )}
      </div>

      {plannerOpen && (
        <DestinationPlannerModal
          trip={trip}
          savedPlaces={savedPlaces}
          draftDestinations={draftDestinations}
          loading={plannerLoading}
          setLoading={setPlannerLoading}
          setDraftDestinations={setDraftDestinations}
          addSavedPlace={addSavedPlace}
          onClose={() => setPlannerOpen(false)}
          onSave={() => {
            patch({ destinations: draftDestinations });
            setPlannerOpen(false);
          }}
        />
      )}

      {active && (
        <Modal
          open={intelOpen}
          title={`${flagEmoji(active.location.countryCode)} ${active.location.name} — Destination insights`}
          onClose={() => setIntelOpen(false)}
          footer={
            <button className="btn-primary" onClick={() => setIntelOpen(false)}>
              Close
            </button>
          }
        >
          <div className="rounded-xl border border-violet-400/20 bg-violet-500/[0.06] p-3 text-sm text-violet-100">
            <span className="font-semibold">Why this place matters:</span>{" "}
            {active.summary
              ? active.summary.split(".")[0] + "."
              : `${active.location.name} is a strong stop on your route for culture, local context, and content opportunities.`}
          </div>
          <DestinationIntel snapshot={active} />
        </Modal>
      )}
    </div>
  );
}

function DestinationPlannerModal({
  trip,
  savedPlaces,
  draftDestinations,
  loading,
  setLoading,
  setDraftDestinations,
  addSavedPlace,
  onClose,
  onSave,
}: {
  trip: Trip;
  savedPlaces: DestinationSnapshot[];
  draftDestinations: Trip["destinations"];
  loading: boolean;
  setLoading: (v: boolean) => void;
  setDraftDestinations: (v: Trip["destinations"]) => void;
  addSavedPlace: (snap: DestinationSnapshot) => void;
  onClose: () => void;
  onSave: () => void;
}) {
  const addDraftDestination = async (place: PlaceResult) => {
    setLoading(true);
    try {
      const snap = await buildDestinationSnapshot(place);
      addSavedPlace(snap);
      setDraftDestinations([...draftDestinations, { snapshot: snap }]);
    } finally {
      setLoading(false);
    }
  };
  const addFromLibrary = (snap: DestinationSnapshot) => {
    if (
      draftDestinations.some(
        (d) =>
          d.snapshot.location.name === snap.location.name &&
          d.snapshot.location.countryCode === snap.location.countryCode
      )
    )
      return;
    setDraftDestinations([...draftDestinations, { snapshot: snap }]);
  };
  const removeDraft = (idx: number) =>
    setDraftDestinations(draftDestinations.filter((_, i) => i !== idx));
  const moveDraft = (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= draftDestinations.length) return;
    const next = [...draftDestinations];
    [next[idx], next[nextIdx]] = [next[nextIdx], next[idx]];
    setDraftDestinations(next);
  };
  const shuffleDraft = () => {
    if (draftDestinations.length < 2) return;
    const next = [...draftDestinations];
    for (let i = next.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [next[i], next[j]] = [next[j], next[i]];
    }
    setDraftDestinations(next);
  };

  return createPortal(
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm">
      <div className="flex h-full w-full flex-col p-4">
        <div className="mb-3 flex items-center justify-between rounded-xl border border-white/10 bg-ink-900/80 px-4 py-2.5">
          <div className="font-display text-sm font-semibold text-white">
            Destination Planner <span className="text-white/40">({draftDestinations.length})</span>
          </div>
          <div className="flex items-center gap-2">
            <button className="btn-ghost !py-1.5 !text-xs" onClick={shuffleDraft} disabled={draftDestinations.length < 2}>
              <Shuffle size={13} /> Shuffle
            </button>
            <button className="btn-ghost !py-1.5 !text-xs" onClick={onClose}>
              Cancel
            </button>
            <button className="btn-primary !py-1.5 !text-xs" onClick={onSave}>
              <Save size={13} /> Save trip changes
            </button>
          </div>
        </div>

        <div className="grid min-h-0 flex-1 gap-4 lg:grid-cols-[minmax(0,1fr)_420px]">
          <div className="min-h-0 rounded-2xl border border-white/10 bg-ink-900/85 p-3">
            <TripMap trip={{ ...trip, destinations: draftDestinations }} />
          </div>

          <div className="min-h-0 rounded-2xl border border-white/10 bg-ink-900/85 p-4">
            <h3 className="mb-3 font-display text-base font-semibold text-white">Stops & order</h3>
            <LocationSearch onSelect={addDraftDestination} placeholder="Add destination to this plan..." />
            {loading && (
              <div className="mt-3 flex items-center gap-2 text-sm text-white/50">
                <Loader2 className="animate-spin" size={15} /> Fetching destination intel...
              </div>
            )}
            {savedPlaces.length > 0 && (
              <div className="mt-3">
                <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-white/40">Saved places</div>
                <div className="flex max-h-20 flex-wrap gap-1.5 overflow-y-auto">
                  {savedPlaces.map((sp, i) => (
                    <button
                      key={i}
                      onClick={() => addFromLibrary(sp)}
                      className="chip border-white/10 text-white/60 transition hover:border-white/30 hover:text-white"
                    >
                      {flagEmoji(sp.location.countryCode)} {sp.location.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-3 text-xs text-white/45">Drag or use arrows. Changes apply only after Save.</div>
            <div className="mt-2 max-h-[calc(100%-180px)] overflow-y-auto pr-1">
              {draftDestinations.length === 0 ? (
                <div className="rounded-xl border border-dashed border-white/10 p-3 text-sm text-white/40">
                  Add destinations to start planning the route.
                </div>
              ) : (
                <Reorder.Group
                  axis="y"
                  values={draftDestinations}
                  onReorder={setDraftDestinations}
                  className="space-y-2"
                >
                  {draftDestinations.map((d, i) => (
                    <Reorder.Item
                      key={`${d.snapshot.location.name}-${d.snapshot.location.countryCode}-${d.snapshot.fetchedAt}-${i}`}
                      value={d}
                      className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-2.5 py-2"
                    >
                      <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-white/[0.08] text-[11px] font-bold text-white/70">
                        {i + 1}
                      </span>
                      <button className="text-white/35 hover:text-white/70" title="Drag to reorder">
                        <GripVertical size={15} />
                      </button>
                      <span className="flex-1 truncate text-sm text-white/80">
                        {flagEmoji(d.snapshot.location.countryCode)} {d.snapshot.location.name}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          className="rounded-md border border-white/10 bg-white/[0.03] p-1 text-white/50 transition hover:text-white disabled:opacity-30"
                          title="Move up"
                          disabled={i === 0}
                          onClick={() => moveDraft(i, -1)}
                        >
                          <ArrowUp size={12} />
                        </button>
                        <button
                          className="rounded-md border border-white/10 bg-white/[0.03] p-1 text-white/50 transition hover:text-white disabled:opacity-30"
                          title="Move down"
                          disabled={i === draftDestinations.length - 1}
                          onClick={() => moveDraft(i, 1)}
                        >
                          <ArrowDown size={12} />
                        </button>
                      </div>
                      <button className="text-white/30 hover:text-rose-400" onClick={() => removeDraft(i)}>
                        <X size={14} />
                      </button>
                    </Reorder.Item>
                  ))}
                </Reorder.Group>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}

// ---------------- Itinerary ----------------
function ItineraryTab({ trip, patch }: { trip: Trip; patch: (p: Partial<Trip>) => void }) {
  const [editing, setEditing] = useState<ItineraryItem | null>(null);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));
  const days = tripDaysList(trip);

  if (days.length === 0) {
    return (
      <div className="card text-center text-sm text-white/40">
        Enter the number of days (or a start &amp; end date) in the trip header to build a day-by-day itinerary.
      </div>
    );
  }

  const itemsByDay = (index: number) =>
    trip.itinerary
      .filter((it) => it.dayIndex === index)
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || (a.time || "").localeCompare(b.time || ""));

  const onDragEnd = (e: DragEndEvent) => {
    const { active, over } = e;
    if (!over) return;
    const activeId = String(active.id);
    const overId = String(over.id);
    if (activeId === overId) return;
    const activeItem = trip.itinerary.find((it) => it.id === activeId);
    if (!activeItem) return;

    let targetDay: number | null = null;
    if (overId.startsWith("day:")) targetDay = Number(overId.slice(4));
    else targetDay = trip.itinerary.find((it) => it.id === overId)?.dayIndex ?? null;
    if (targetDay == null || Number.isNaN(targetDay)) return;

    const sourceDay = activeItem.dayIndex;
    let ids = itemsByDay(targetDay).map((it) => it.id);
    if (sourceDay === targetDay) {
      const oldIndex = ids.indexOf(activeId);
      const newIndex = ids.indexOf(overId);
      if (oldIndex !== -1 && newIndex !== -1) ids = arrayMove(ids, oldIndex, newIndex);
    } else {
      ids = ids.filter((id) => id !== activeId);
      const insertAt = overId.startsWith("day:") ? ids.length : Math.max(0, ids.indexOf(overId));
      ids.splice(insertAt, 0, activeId);
    }
    const orderMap = new Map(ids.map((id, i) => [id, i]));
    patch({
      itinerary: trip.itinerary.map((it) =>
        it.id === activeId
          ? { ...it, dayIndex: targetDay!, order: orderMap.get(it.id) ?? it.order }
          : orderMap.has(it.id)
          ? { ...it, order: orderMap.get(it.id)! }
          : it
      ),
    });
  };

  const saveItem = (item: ItineraryItem) => {
    const exists = trip.itinerary.some((it) => it.id === item.id);
    patch({
      itinerary: exists
        ? trip.itinerary.map((it) => (it.id === item.id ? item : it))
        : [...trip.itinerary, item],
    });
    setEditing(null);
  };
  const removeItem = (id: string) => patch({ itinerary: trip.itinerary.filter((it) => it.id !== id) });

  return (
    <div className="space-y-4">
      <DndContext sensors={sensors} collisionDetection={closestCorners} onDragEnd={onDragEnd}>
        <div className="space-y-3">
          {days.map((day) => {
            const items = itemsByDay(day.index);
            const label = day.date
              ? parseYmd(day.date).toLocaleDateString("default", { weekday: "short", month: "short", day: "numeric" })
              : `Day ${day.index}`;
            const dayCost = items.reduce((s, it) => s + (it.cost || 0), 0);
            return (
              <ItineraryDay
                key={day.index}
                dayIndex={day.index}
                index={day.index - 1}
                label={label}
                items={items}
                cost={dayCost}
                currency={trip.currency}
                onAdd={() =>
                  setEditing({ id: uid(), dayIndex: day.index, title: "", type: "activity", order: items.length })
                }
                onEdit={setEditing}
                onRemove={removeItem}
              />
            );
          })}
        </div>
      </DndContext>

      {editing && (
        <ItineraryEditor
          item={editing}
          currency={trip.currency}
          bookings={trip.bookings}
          onClose={() => setEditing(null)}
          onSave={saveItem}
        />
      )}
    </div>
  );
}

function ItineraryDay({
  dayIndex,
  index,
  label,
  items,
  cost,
  currency,
  onAdd,
  onEdit,
  onRemove,
}: {
  dayIndex: number;
  index: number;
  label: string;
  items: ItineraryItem[];
  cost: number;
  currency: string;
  onAdd: () => void;
  onEdit: (it: ItineraryItem) => void;
  onRemove: (id: string) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `day:${dayIndex}` });
  return (
    <div className={`rounded-2xl border p-4 transition ${isOver ? "border-violet-400/40 bg-violet-500/[0.06]" : "border-white/10 bg-white/[0.02]"}`}>
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="grid h-7 w-7 place-items-center rounded-lg bg-white/[0.06] text-xs font-bold text-white/70">
            {index + 1}
          </span>
          <span className="font-display text-sm font-semibold text-white">{label}</span>
          {cost > 0 && <span className="chip border-white/10 text-white/50">{money(cost, currency)}</span>}
        </div>
        <button className="btn-ghost !px-2 !py-1 !text-xs" onClick={onAdd}>
          <Plus size={14} /> Add
        </button>
      </div>
      <SortableContext items={items.map((it) => it.id)} strategy={verticalListSortingStrategy}>
        <div ref={setNodeRef} className="min-h-[16px] space-y-2">
          {items.map((it) => (
            <ItineraryRow key={it.id} item={it} currency={currency} onEdit={() => onEdit(it)} onRemove={() => onRemove(it.id)} />
          ))}
          {items.length === 0 && (
            <div className="rounded-lg border border-dashed border-white/10 p-2 text-center text-[11px] text-white/25">
              Drop items here or add one
            </div>
          )}
        </div>
      </SortableContext>
    </div>
  );
}

function ItineraryRow({
  item,
  currency,
  onEdit,
  onRemove,
}: {
  item: ItineraryItem;
  currency: string;
  onEdit: () => void;
  onRemove: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: item.id });
  const meta = ITIN_META[item.type];
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition, opacity: isDragging ? 0.4 : 1 }}
      {...attributes}
      {...listeners}
      className="glass glass-hover flex cursor-grab items-center gap-2 rounded-xl p-2.5"
    >
      <span className="text-base" style={{ color: meta.color }}>{meta.icon}</span>
      <div className="min-w-0 flex-1" onClick={onEdit}>
        <div className="truncate text-sm font-medium text-white">
          {item.time ? <span className="text-white/50">{item.time} · </span> : null}
          {item.title || "Untitled"}
        </div>
        {(item.location || item.cost) && (
          <div className="truncate text-[11px] text-white/40">
            {item.location}{item.location && item.cost ? " · " : ""}{item.cost ? money(item.cost, currency) : ""}
          </div>
        )}
      </div>
      <button className="text-white/30 hover:text-rose-400" onClick={(e) => { e.stopPropagation(); onRemove(); }}>
        <Trash2 size={14} />
      </button>
    </div>
  );
}

function ItineraryEditor({
  item,
  currency,
  bookings,
  onClose,
  onSave,
}: {
  item: ItineraryItem;
  currency: string;
  bookings: Booking[];
  onClose: () => void;
  onSave: (it: ItineraryItem) => void;
}) {
  const [draft, setDraft] = useState<ItineraryItem>(item);
  const set = (p: Partial<ItineraryItem>) => setDraft({ ...draft, ...p });
  return (
    <Modal
      open
      title="Itinerary item"
      onClose={onClose}
      footer={
        <>
          <button className="btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn-primary" onClick={() => onSave({ ...draft, title: draft.title.trim() || "Untitled" })}>Save</button>
        </>
      }
    >
      <div>
        <label className="label">Title</label>
        <input className="input" value={draft.title} onChange={(e) => set({ title: e.target.value })} autoFocus />
      </div>
      <div>
        <label className="label">Type</label>
        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(ITIN_META) as ItineraryType[]).map((t) => {
            const m = ITIN_META[t];
            const on = draft.type === t;
            return (
              <button
                key={t}
                onClick={() => set({ type: t })}
                className="rounded-full border px-3 py-1.5 text-xs font-medium transition"
                style={on ? { borderColor: `${m.color}66`, background: `${m.color}22`, color: m.color } : { borderColor: "rgba(255,255,255,0.08)", color: "rgba(255,255,255,0.6)" }}
              >
                {m.icon} {m.label}
              </button>
            );
          })}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label">Time</label>
          <input type="time" className="input" value={draft.time || ""} onChange={(e) => set({ time: e.target.value || undefined })} />
        </div>
        <div>
          <label className="label">Cost ({currency})</label>
          <input type="number" className="input" value={draft.cost ?? ""} onChange={(e) => set({ cost: e.target.value ? Number(e.target.value) : undefined })} placeholder="0" />
        </div>
      </div>
      <div>
        <label className="label">Location</label>
        <input
          className="input"
          value={draft.location || ""}
          onChange={(e) => set({ location: e.target.value || undefined })}
          placeholder="Where?"
        />
        <div className="mt-2">
          <LocationSearch
            placeholder="Search real place for this itinerary item..."
            onSelect={(place) => {
              const parts = [place.name, place.admin1, place.country].filter(Boolean);
              const label = Array.from(new Set(parts)).join(", ");
              set({ location: label || place.name });
            }}
          />
        </div>
        <div className="mt-1 text-[11px] text-white/35">
          Tip: pick from search for a real location, or type your own custom spot.
        </div>
      </div>
      {bookings.length > 0 && (
        <div>
          <label className="label">Linked booking</label>
          <select className="input" value={draft.bookingId || ""} onChange={(e) => set({ bookingId: e.target.value || undefined })}>
            <option value="">None</option>
            {bookings.map((b) => (
              <option key={b.id} value={b.id}>{b.title}</option>
            ))}
          </select>
        </div>
      )}
      <div>
        <label className="label">Notes</label>
        <textarea className="input min-h-[60px]" value={draft.notes || ""} onChange={(e) => set({ notes: e.target.value || undefined })} />
      </div>
    </Modal>
  );
}

// ---------------- Bookings ----------------
function BookingsTab({ trip, patch }: { trip: Trip; patch: (p: Partial<Trip>) => void }) {
  const [editing, setEditing] = useState<Booking | null>(null);
  const save = (b: Booking) => {
    const exists = trip.bookings.some((x) => x.id === b.id);
    patch({ bookings: exists ? trip.bookings.map((x) => (x.id === b.id ? b : x)) : [...trip.bookings, b] });
    setEditing(null);
  };
  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <button
          className="btn-primary"
          onClick={() => setEditing({ id: uid(), kind: "flight", title: "", status: "planned", currency: trip.currency })}
        >
          <Plus size={16} /> Add booking
        </button>
      </div>
      {trip.bookings.length === 0 && (
        <div className="card text-center text-sm text-white/40">No bookings yet.</div>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        {trip.bookings.map((b) => {
          const { Icon, label } = BOOKING_META[b.kind];
          return (
            <div key={b.id} className="card glass-hover cursor-pointer" onClick={() => setEditing(b)}>
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="grid h-9 w-9 place-items-center rounded-lg bg-white/[0.06] text-cyan-300"><Icon size={16} /></span>
                  <div>
                    <div className="font-display text-sm font-semibold text-white">{b.title || label}</div>
                    <div className="text-xs text-white/45">{b.provider}{b.ref ? ` · ${b.ref}` : ""}</div>
                  </div>
                </div>
                <button className="text-white/30 hover:text-rose-400" onClick={(e) => { e.stopPropagation(); patch({ bookings: trip.bookings.filter((x) => x.id !== b.id) }); }}>
                  <Trash2 size={15} />
                </button>
              </div>
              <div className="mt-2 flex items-center justify-between text-xs">
                <span className={`chip ${b.status === "paid" ? "border-emerald-400/40 text-emerald-300" : b.status === "booked" ? "border-cyan-400/40 text-cyan-300" : "border-white/10 text-white/50"}`}>{b.status}</span>
                {b.cost ? <span className="font-medium text-white/70">{money(b.cost, b.currency || trip.currency)}</span> : null}
              </div>
            </div>
          );
        })}
      </div>
      {editing && <BookingEditor booking={editing} currency={trip.currency} onClose={() => setEditing(null)} onSave={save} />}
    </div>
  );
}

function BookingEditor({ booking, currency, onClose, onSave }: { booking: Booking; currency: string; onClose: () => void; onSave: (b: Booking) => void }) {
  const [draft, setDraft] = useState<Booking>(booking);
  const set = (p: Partial<Booking>) => setDraft({ ...draft, ...p });
  return (
    <Modal
      open
      title="Booking"
      onClose={onClose}
      footer={
        <>
          <button className="btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn-primary" onClick={() => onSave({ ...draft, title: draft.title.trim() || BOOKING_META[draft.kind].label })}>Save</button>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label">Kind</label>
          <select className="input" value={draft.kind} onChange={(e) => set({ kind: e.target.value as BookingKind })}>
            {(Object.keys(BOOKING_META) as BookingKind[]).map((k) => (
              <option key={k} value={k}>{BOOKING_META[k].label}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Status</label>
          <select className="input" value={draft.status} onChange={(e) => set({ status: e.target.value as BookingStatus })}>
            {(["planned", "booked", "paid"] as BookingStatus[]).map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
      </div>
      <div>
        <label className="label">Title</label>
        <input className="input" value={draft.title} onChange={(e) => set({ title: e.target.value })} placeholder="e.g. Emirates EK203" autoFocus />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label">Provider</label>
          <input className="input" value={draft.provider || ""} onChange={(e) => set({ provider: e.target.value || undefined })} />
        </div>
        <div>
          <label className="label">Confirmation #</label>
          <input className="input" value={draft.ref || ""} onChange={(e) => set({ ref: e.target.value || undefined })} />
        </div>
        <div>
          <label className="label">Cost ({currency})</label>
          <input type="number" className="input" value={draft.cost ?? ""} onChange={(e) => set({ cost: e.target.value ? Number(e.target.value) : undefined })} />
        </div>
        <div>
          <label className="label">Start</label>
          <input type="datetime-local" className="input" value={draft.start || ""} onChange={(e) => set({ start: e.target.value || undefined })} />
        </div>
        <div>
          <label className="label">End</label>
          <input type="datetime-local" className="input" value={draft.end || ""} onChange={(e) => set({ end: e.target.value || undefined })} />
        </div>
      </div>
      <div>
        <label className="label">Confirmation link</label>
        <input className="input" value={draft.url || ""} onChange={(e) => set({ url: e.target.value || undefined })} placeholder="https://" />
      </div>
      <div>
        <label className="label">Notes</label>
        <textarea className="input min-h-[60px]" value={draft.notes || ""} onChange={(e) => set({ notes: e.target.value || undefined })} />
      </div>
    </Modal>
  );
}

// ---------------- Packing ----------------
function PackingTab({ trip, patch }: { trip: Trip; patch: (p: Partial<Trip>) => void }) {
  const trips = useStore((s) => s.trips);
  const content = useStore((s) => s.content);
  const [label, setLabel] = useState("");
  const [category, setCategory] = useState("General");
  const packed = trip.packing.filter((p) => p.packed).length;
  const pct = trip.packing.length ? Math.round((packed / trip.packing.length) * 100) : 0;

  const cats = Array.from(new Set(trip.packing.map((p) => p.category)));
  const add = () => {
    if (!label.trim()) return;
    patch({ packing: [...trip.packing, { id: uid(), label: label.trim(), category: category.trim() || "General", qty: 1, packed: false }] });
    setLabel("");
  };
  const toggle = (id: string) => patch({ packing: trip.packing.map((p) => (p.id === id ? { ...p, packed: !p.packed } : p)) });
  const remove = (id: string) => patch({ packing: trip.packing.filter((p) => p.id !== id) });
  const applyPreset = (name: string) => {
    const existing = new Set(trip.packing.map((p) => p.label.toLowerCase()));
    const additions: PackingItem[] = PACKING_PRESETS[name]
      .filter((p) => !existing.has(p.label.toLowerCase()))
      .map((p) => ({ id: uid(), label: p.label, category: p.category, qty: 1, packed: false }));
    patch({ packing: [...trip.packing, ...additions] });
  };
  const copyFrom = (sourceId: string) => {
    const src = trips.find((t) => t.id === sourceId);
    if (!src) return;
    const existing = new Set(trip.packing.map((p) => p.label.toLowerCase()));
    const additions = src.packing
      .filter((p) => !existing.has(p.label.toLowerCase()))
      .map((p) => ({ ...p, id: uid(), packed: false }));
    patch({ packing: [...trip.packing, ...additions] });
  };

  // Gear referenced by the shoot plans of this trip's planned videos.
  const shootGear = Array.from(
    new Set(
      content
        .filter((c) => c.tripId === trip.id)
        .flatMap((c) => (c.production?.gear || []).map((g) => g.label.trim()))
        .filter(Boolean)
    )
  );
  const importGearFromShoots = () => {
    const existing = new Set(trip.packing.map((p) => p.label.toLowerCase()));
    const additions: PackingItem[] = shootGear
      .filter((label) => !existing.has(label.toLowerCase()))
      .map((label) => ({ id: uid(), label, category: "Gear", qty: 1, packed: false }));
    if (additions.length) patch({ packing: [...trip.packing, ...additions] });
  };

  return (
    <div className="space-y-4">
      <div className="card">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="font-display text-base font-semibold text-white">Packing checklist</h3>
          <span className="text-xs text-white/50">{packed}/{trip.packing.length} packed</span>
        </div>
        <div className="mb-4 h-2 overflow-hidden rounded-full bg-white/10">
          <div className="h-full rounded-full bg-gradient-to-r from-fuchsia-500 to-cyan-400" style={{ width: `${pct}%` }} />
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <input className="input flex-1 min-w-[160px]" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Add item" onKeyDown={(e) => e.key === "Enter" && add()} />
          <input className="input w-32" value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Category" />
          <button className="btn-primary" onClick={add}><Plus size={16} /> Add</button>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] text-white/40">Presets:</span>
          {Object.keys(PACKING_PRESETS).map((name) => (
            <button key={name} className="chip border-white/10 text-white/60 hover:text-white" onClick={() => applyPreset(name)}>+ {name}</button>
          ))}
          {shootGear.length > 0 && (
            <button
              className="chip border-cyan-400/30 bg-cyan-500/10 text-cyan-200/80 hover:text-cyan-100"
              onClick={importGearFromShoots}
              title="Add gear from your planned videos' shot plans"
            >
              + Gear from shoots ({shootGear.length})
            </button>
          )}
          {trips.filter((t) => t.id !== trip.id && t.packing.length > 0).length > 0 && (
            <select
              className="input h-7 w-auto !py-0 text-xs"
              value=""
              onChange={(e) => e.target.value && copyFrom(e.target.value)}
            >
              <option value="">Copy from trip…</option>
              {trips.filter((t) => t.id !== trip.id && t.packing.length > 0).map((t) => (
                <option key={t.id} value={t.id}>{t.title}</option>
              ))}
            </select>
          )}
        </div>
      </div>

      {cats.map((cat) => (
        <div key={cat} className="card">
          <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-white/40">{cat}</div>
          <div className="space-y-1.5">
            {trip.packing.filter((p) => p.category === cat).map((p) => (
              <div key={p.id} className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.02] p-2">
                <button onClick={() => toggle(p.id)} className={`grid h-5 w-5 place-items-center rounded border ${p.packed ? "border-emerald-400 bg-emerald-400/20 text-emerald-300" : "border-white/20 text-transparent"}`}>
                  ✓
                </button>
                <span className={`flex-1 text-sm ${p.packed ? "text-white/40 line-through" : "text-white/80"}`}>{p.label}</span>
                <button className="text-white/30 hover:text-rose-400" onClick={() => remove(p.id)}><Trash2 size={14} /></button>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

// ---------------- Budget ----------------
function BudgetTab({ trip, patch }: { trip: Trip; patch: (p: Partial<Trip>) => void }) {
  const [expDraft, setExpDraft] = useState({ label: "", category: "General", amount: "" });
  const [lineDraft, setLineDraft] = useState({ category: "", planned: "" });

  // If per-category planning exists, use its total as the effective planned
  // budget so the top "Planned" KPI always reflects what the user entered.
  const linesPlanned = trip.budget.lines.reduce((s, l) => s + (l.planned || 0), 0);
  const effectivePlanned = linesPlanned > 0 ? linesPlanned : trip.budget.plannedTotal;
  const bookingsTotal = trip.bookings.reduce((s, b) => s + (b.cost || 0), 0);
  const expenseTotal = trip.budget.expenses.reduce((s, e) => s + e.amount, 0);
  const spent = bookingsTotal + expenseTotal;
  const remaining = effectivePlanned - spent;
  const overBudget = effectivePlanned > 0 && spent > effectivePlanned;

  const actualByCat = (cat: string) =>
    trip.budget.expenses.filter((e) => e.category === cat).reduce((s, e) => s + e.amount, 0);

  const setPlannedTotal = (v: number) => patch({ budget: { ...trip.budget, plannedTotal: v } });
  const addLine = () => {
    if (!lineDraft.category.trim()) return;
    patch({ budget: { ...trip.budget, lines: [...trip.budget.lines, { category: lineDraft.category.trim(), planned: Number(lineDraft.planned) || 0 }] } });
    setLineDraft({ category: "", planned: "" });
  };
  const removeLine = (i: number) => patch({ budget: { ...trip.budget, lines: trip.budget.lines.filter((_, j) => j !== i) } });
  const addExpense = () => {
    if (!expDraft.label.trim() || !expDraft.amount) return;
    const exp: Expense = { id: uid(), label: expDraft.label.trim(), category: expDraft.category.trim() || "General", amount: Number(expDraft.amount) || 0, currency: trip.currency, date: ymd(new Date()) };
    patch({ budget: { ...trip.budget, expenses: [exp, ...trip.budget.expenses] } });
    setExpDraft({ label: "", category: "General", amount: "" });
  };
  const removeExpense = (id: string) => patch({ budget: { ...trip.budget, expenses: trip.budget.expenses.filter((e) => e.id !== id) } });

  return (
    <div className="space-y-4">
      {overBudget && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-200">
          <AlertTriangle size={16} /> Over budget by {money(spent - effectivePlanned, trip.currency)}.
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-4">
        <div className="card">
          <div className="text-[11px] uppercase tracking-wider text-white/40">Planned</div>
          <input
            type="number"
            className="mt-1 w-full bg-transparent font-display text-xl font-bold text-white outline-none disabled:opacity-80"
            value={effectivePlanned || ""}
            onChange={(e) => setPlannedTotal(Number(e.target.value) || 0)}
            placeholder="0"
            disabled={linesPlanned > 0}
            title={linesPlanned > 0 ? "Planned total is summed from your categories below" : undefined}
          />
          {linesPlanned > 0 && (
            <div className="mt-1 text-[11px] text-white/35">
              Auto from categories ({trip.budget.lines.length}) — edit lines below
            </div>
          )}
        </div>
        <div className="card">
          <div className="text-[11px] uppercase tracking-wider text-white/40">Spent</div>
          <div className="mt-1 font-display text-xl font-bold text-white">{money(spent, trip.currency)}</div>
        </div>
        <div className="card">
          <div className="text-[11px] uppercase tracking-wider text-white/40">Remaining</div>
          <div className={`mt-1 font-display text-xl font-bold ${remaining < 0 ? "text-rose-300" : "text-emerald-300"}`}>{money(remaining, trip.currency)}</div>
        </div>
        <div className="card">
          <div className="text-[11px] uppercase tracking-wider text-white/40">Bookings</div>
          <div className="mt-1 font-display text-xl font-bold text-white">{money(bookingsTotal, trip.currency)}</div>
        </div>
      </div>

      {effectivePlanned > 0 && (
        <div className="card">
          <div className="mb-1.5 flex items-center justify-between text-xs text-white/55">
            <span>Budget used</span>
            <span className={remaining < 0 ? "text-rose-300" : "text-white/70"}>
              {money(spent, trip.currency)} of {money(effectivePlanned, trip.currency)} ·{" "}
              {Math.round((spent / effectivePlanned) * 100)}%
            </span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full transition-all"
              style={{
                width: `${Math.min(100, (spent / effectivePlanned) * 100)}%`,
                background: overBudget
                  ? "#f43f5e"
                  : spent / effectivePlanned > 0.8
                  ? "#fbbf24"
                  : "linear-gradient(to right,#a855f7,#22d3ee)",
              }}
            />
          </div>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card">
          <h3 className="mb-3 font-display text-base font-semibold text-white">Categories (planned vs actual)</h3>
          <div className="space-y-2">
            {trip.budget.lines.map((line, i) => {
              const actual = actualByCat(line.category);
              const over = actual > line.planned && line.planned > 0;
              const pct = line.planned ? Math.min(100, Math.round((actual / line.planned) * 100)) : 0;
              return (
                <div key={i} className="rounded-xl border border-white/10 bg-white/[0.02] p-2.5">
                  <div className="mb-1 flex items-center justify-between text-sm">
                    <span className="text-white/80">{line.category}</span>
                    <div className="flex items-center gap-2">
                      <span className={over ? "text-rose-300" : "text-white/60"}>{money(actual, trip.currency)} / {money(line.planned, trip.currency)}</span>
                      <button className="text-white/30 hover:text-rose-400" onClick={() => removeLine(i)}><X size={13} /></button>
                    </div>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                    <div className="h-full rounded-full" style={{ width: `${pct}%`, background: over ? "#f43f5e" : "linear-gradient(to right,#a855f7,#22d3ee)" }} />
                  </div>
                </div>
              );
            })}
            {trip.budget.lines.length === 0 && <div className="text-sm text-white/30">No categories yet.</div>}
          </div>
          <div className="mt-3 flex gap-2">
            <input className="input flex-1" value={lineDraft.category} onChange={(e) => setLineDraft({ ...lineDraft, category: e.target.value })} placeholder="Category (e.g. Food)" />
            <input type="number" className="input w-28" value={lineDraft.planned} onChange={(e) => setLineDraft({ ...lineDraft, planned: e.target.value })} placeholder="Planned" />
            <button className="btn-ghost" onClick={addLine}><Plus size={16} /></button>
          </div>
        </div>

        <div className="card">
          <h3 className="mb-3 font-display text-base font-semibold text-white">Expenses</h3>
          <div className="max-h-64 space-y-1.5 overflow-y-auto">
            {trip.budget.expenses.map((e) => (
              <div key={e.id} className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.02] p-2 text-sm">
                <span className="flex-1 truncate text-white/80">{e.label}</span>
                <span className="chip border-white/10 text-white/40">{e.category}</span>
                <span className="font-medium text-white/70">{money(e.amount, e.currency || trip.currency)}</span>
                <button className="text-white/30 hover:text-rose-400" onClick={() => removeExpense(e.id)}><Trash2 size={13} /></button>
              </div>
            ))}
            {trip.budget.expenses.length === 0 && <div className="text-sm text-white/30">No expenses logged.</div>}
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <input className="input flex-1 min-w-[120px]" value={expDraft.label} onChange={(e) => setExpDraft({ ...expDraft, label: e.target.value })} placeholder="Expense" />
            <input className="input w-28" value={expDraft.category} onChange={(e) => setExpDraft({ ...expDraft, category: e.target.value })} placeholder="Category" />
            <input type="number" className="input w-24" value={expDraft.amount} onChange={(e) => setExpDraft({ ...expDraft, amount: e.target.value })} placeholder="Amount" />
            <button className="btn-primary" onClick={addExpense}><Plus size={16} /></button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------------- Planned Videos ----------------
const CONTENT_STATUS_LABELS: Record<ContentStatus, string> = {
  idea: "Idea",
  scripting: "Scripting",
  filming: "Filming",
  editing: "Editing",
  scheduled: "Scheduled",
  posted: "Posted",
};
const CONTENT_PRIORITYS: ContentPriority[] = ["high", "medium", "low"];

type VideoGroupBy = "destination" | "day" | "platform";

function PlannedVideosTab({
  trip,
  content,
  pillars,
  platforms,
  addContent,
  updateContent,
}: {
  trip: Trip;
  content: ContentItem[];
  pillars: { id: string; name: string; icon: string }[];
  platforms: { id: string; name: string; formats: { id: string; name: string }[] }[];
  addContent: (c: Omit<ContentItem, "id" | "createdAt" | "updatedAt">) => void;
  updateContent: (id: string, patch: Partial<ContentItem>) => void;
}) {
  const linked = useMemo(
    () => content.filter((c) => c.tripId === trip.id),
    [content, trip.id]
  );

  const [groupBy, setGroupBy] = useState<VideoGroupBy>("destination");
  const [title, setTitle] = useState("");
  const [createPlatform, setCreatePlatform] = useState(platforms[0]?.id || "");
  const [createFormat, setCreateFormat] = useState(platforms[0]?.formats[0]?.id || "");
  const [createDestination, setCreateDestination] = useState("");
  const [createDay, setCreateDay] = useState("");
  const [detailId, setDetailId] = useState<string | null>(null);
  const [showSchedule, setShowSchedule] = useState(true);

  useEffect(() => {
    if (!createPlatform || !platforms.some((p) => p.id === createPlatform)) {
      const next = platforms[0]?.id || "";
      setCreatePlatform(next);
      setCreateFormat(platforms.find((p) => p.id === next)?.formats[0]?.id || "");
    }
  }, [createPlatform, platforms]);

  useEffect(() => {
    const createPf = platforms.find((p) => p.id === createPlatform);
    if (!createPf) {
      setCreateFormat("");
      return;
    }
    if (!createPf.formats.some((f) => f.id === createFormat)) {
      setCreateFormat(createPf.formats[0]?.id || "");
    }
  }, [createPlatform, createFormat, platforms]);

  // Day count mirrors the source-of-truth logic used in TripDetail's header.
  const span =
    trip.startDate && trip.endDate
      ? Math.max(1, Math.round((parseYmd(trip.endDate).getTime() - parseYmd(trip.startDate).getTime()) / 86400000) + 1)
      : 0;
  const maxItinIdx = trip.itinerary.reduce((m, it) => Math.max(m, it.dayIndex || 0), 0);
  const baseDays = typeof trip.days === "number" ? trip.days : span;
  const dayCount = Math.max(baseDays, maxItinIdx, 0);
  const dayOptions = Array.from({ length: dayCount }, (_, i) => i + 1);
  const destinationNames = trip.destinations.map((d) => d.snapshot.location.name);
  const dayLabel = (idx: number) => {
    const date = trip.startDate ? ymd(addDays(parseYmd(trip.startDate), idx - 1)) : undefined;
    return date ? `Day ${idx} · ${fmtDate(date)}` : `Day ${idx}`;
  };

  const platformName = (id: string) => platforms.find((p) => p.id === id)?.name || id;
  const formatName = (pid: string, fid: string) =>
    platforms.find((p) => p.id === pid)?.formats.find((f) => f.id === fid)?.name || fid;

  const groups = useMemo(() => {
    type Group = { key: string; label: string; items: ContentItem[] };
    if (groupBy === "platform") {
      return platforms
        .filter((p) => linked.some((c) => c.platform === p.id))
        .map<Group>((p) => ({
          key: p.id,
          label: p.name,
          items: linked.filter((c) => c.platform === p.id),
        }));
    }
    if (groupBy === "day") {
      const days = Array.from(
        new Set(
          linked
            .filter((c) => typeof c.tripDayIndex === "number")
            .map((c) => c.tripDayIndex as number)
        )
      ).sort((a, b) => a - b);
      const gs: Group[] = days.map((d) => ({
        key: `d${d}`,
        label: dayLabel(d),
        items: linked.filter((c) => c.tripDayIndex === d),
      }));
      const un = linked.filter((c) => typeof c.tripDayIndex !== "number");
      if (un.length) gs.push({ key: "un", label: "Unassigned day", items: un });
      return gs;
    }
    const names = Array.from(
      new Set(linked.filter((c) => c.tripDestination).map((c) => c.tripDestination as string))
    );
    const gs: Group[] = names.map((n) => ({
      key: n,
      label: n,
      items: linked.filter((c) => c.tripDestination === n),
    }));
    const un = linked.filter((c) => !c.tripDestination);
    if (un.length) gs.push({ key: "un", label: "Unassigned destination", items: un });
    return gs;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupBy, linked, platforms, trip.startDate]);

  const schedule = useMemo(() => buildTripShotSchedule(linked), [linked]);
  const totalShots = schedule.reduce((s, g) => s + g.rows.length, 0);
  const totalRuntime = linked.reduce((s, c) => s + tripVideoSummary(c).runtimeSec, 0);

  const addVideo = () => {
    if (!title.trim() || !createPlatform || !createFormat) return;
    addContent({
      title: title.trim(),
      pillarId: pillars[0]?.id || "",
      platform: createPlatform,
      format: createFormat,
      status: "idea",
      priority: "medium",
      tripId: trip.id,
      tripDestination: createDestination || undefined,
      tripDayIndex: createDay ? Number(createDay) : undefined,
    });
    setTitle("");
  };

  const renderVideoCard = (item: ContentItem) => {
    const summary = tripVideoSummary(item);
    const destOptions = Array.from(
      new Set([...destinationNames, ...(item.tripDestination ? [item.tripDestination] : [])])
    );
    return (
      <div key={item.id} className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
        <div className="mb-2 flex items-start justify-between gap-2">
          <div>
            <div className="font-medium text-white">{item.title}</div>
            <div className="text-xs text-white/45">
              {platformName(item.platform)} · {formatName(item.platform, item.format)}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-white/45">CON-{item.number ?? "?"}</span>
            <button
              className="btn-ghost !px-2 !py-1 !text-[11px]"
              onClick={() => setDetailId(item.id)}
            >
              Open details
            </button>
          </div>
        </div>

        {/* Production summary */}
        <div className="mb-2">
          <div className="mb-1 flex items-center justify-between text-[11px] text-white/45">
            <span>Production {summary.readiness}%</span>
            <span>
              🎬 {summary.doneShots}/{summary.shotCount} shots
              {summary.runtimeSec > 0 ? ` · ${formatRuntime(summary.runtimeSec)}` : ""}
            </span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-fuchsia-500 to-cyan-400"
              style={{ width: `${summary.readiness}%` }}
            />
          </div>
        </div>

        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
          <select
            className="input"
            value={item.status}
            onChange={(e) => updateContent(item.id, { status: e.target.value as ContentStatus })}
          >
            {(Object.keys(CONTENT_STATUS_LABELS) as ContentStatus[]).map((status) => (
              <option key={status} value={status}>
                {CONTENT_STATUS_LABELS[status]}
              </option>
            ))}
          </select>
          <select
            className="input"
            value={item.priority || "medium"}
            onChange={(e) => updateContent(item.id, { priority: e.target.value as ContentPriority })}
          >
            {CONTENT_PRIORITYS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
          <select
            className="input"
            value={item.tripDestination || ""}
            onChange={(e) =>
              updateContent(item.id, { tripDestination: e.target.value || undefined })
            }
          >
            <option value="">Destination…</option>
            {destOptions.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
          <select
            className="input"
            value={item.tripDayIndex ? String(item.tripDayIndex) : ""}
            onChange={(e) =>
              updateContent(item.id, {
                tripDayIndex: e.target.value ? Number(e.target.value) : undefined,
              })
            }
          >
            <option value="">Day…</option>
            {dayOptions.map((d) => (
              <option key={d} value={d}>
                Day {d}
              </option>
            ))}
          </select>
          <input
            type="date"
            className="input"
            value={item.targetDate || ""}
            onChange={(e) => updateContent(item.id, { targetDate: e.target.value || undefined })}
          />
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <div className="card">
        <div className="mb-2 font-display text-base font-semibold text-white">Plan a video for this trip</div>
        <div className="flex flex-wrap gap-2">
          <input
            className="input min-w-[200px] flex-1"
            placeholder="Video title..."
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && addVideo()}
          />
          <select
            className="input w-auto"
            value={createPlatform}
            onChange={(e) => setCreatePlatform(e.target.value)}
          >
            {platforms.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <select
            className="input w-auto"
            value={createFormat}
            onChange={(e) => setCreateFormat(e.target.value)}
          >
            {(platforms.find((p) => p.id === createPlatform)?.formats || []).map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
          <select
            className="input w-auto"
            value={createDestination}
            onChange={(e) => setCreateDestination(e.target.value)}
          >
            <option value="">Destination…</option>
            {destinationNames.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
          <select
            className="input w-auto"
            value={createDay}
            onChange={(e) => setCreateDay(e.target.value)}
          >
            <option value="">Day…</option>
            {dayOptions.map((d) => (
              <option key={d} value={d}>
                Day {d}
              </option>
            ))}
          </select>
          <button className="btn-primary" onClick={addVideo}>
            <Plus size={15} /> Add
          </button>
        </div>
      </div>

      {/* Trip-wide shoot schedule */}
      <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
        <button
          className="flex w-full items-center justify-between text-left"
          onClick={() => setShowSchedule((s) => !s)}
        >
          <span className="font-display text-base font-semibold text-white">Shoot Schedule</span>
          <span className="text-xs text-white/45">
            {linked.length} video{linked.length === 1 ? "" : "s"} · {totalShots} shot
            {totalShots === 1 ? "" : "s"}
            {totalRuntime > 0 ? ` · ${formatRuntime(totalRuntime)}` : ""} {showSchedule ? "▾" : "▸"}
          </span>
        </button>
        {showSchedule && (
          <div className="mt-3 space-y-3">
            {schedule.length === 0 && (
              <div className="rounded-lg border border-dashed border-white/10 p-3 text-sm text-white/35">
                No shots planned yet. Add shots inside a video's Production tab (Open details).
              </div>
            )}
            {schedule.map((g) => (
              <div key={g.dayIndex ?? "un"} className="rounded-lg border border-white/10 bg-white/[0.02] p-2.5">
                <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-white/40">
                  {typeof g.dayIndex === "number" ? dayLabel(g.dayIndex) : "Unassigned day"} · {g.rows.length} shot
                  {g.rows.length === 1 ? "" : "s"}
                </div>
                <div className="space-y-1">
                  {g.rows.map((r, i) => (
                    <div
                      key={`${r.videoId}-${r.shot.id}-${i}`}
                      className="flex items-center gap-2 text-xs text-white/70"
                    >
                      <span className={r.shot.done ? "text-emerald-300" : "text-white/30"}>
                        {r.shot.done ? "✓" : "○"}
                      </span>
                      <span className="font-medium text-white/85">{r.shot.shotType || "Shot"}</span>
                      {(r.shot.angle || r.shot.movement) && (
                        <span className="text-white/45">
                          {[r.shot.angle, r.shot.movement].filter(Boolean).join(" / ")}
                        </span>
                      )}
                      {(r.shot.location || r.destination) && (
                        <span className="text-white/40">📍 {r.shot.location || r.destination}</span>
                      )}
                      {r.shot.durationSec ? (
                        <span className="text-white/40">{r.shot.durationSec}s</span>
                      ) : null}
                      <span className="ml-auto truncate text-white/40">{r.videoTitle}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Group by */}
      <div className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] px-2.5 py-1.5">
        <span className="text-xs text-white/40">Group by</span>
        {(["destination", "day", "platform"] as VideoGroupBy[]).map((g) => (
          <button
            key={g}
            onClick={() => setGroupBy(g)}
            className={`rounded-lg px-3 py-1 text-xs font-medium capitalize transition ${
              groupBy === g
                ? "bg-gradient-to-r from-fuchsia-500/35 to-cyan-400/25 text-white"
                : "text-white/55 hover:text-white"
            }`}
          >
            {g}
          </button>
        ))}
      </div>

      {linked.length === 0 && (
        <div className="rounded-xl border border-dashed border-white/10 p-4 text-center text-sm text-white/40">
          No planned videos linked yet — add your first video above.
        </div>
      )}

      <div className="space-y-4">
        {groups.map((group) => (
          <div key={group.key}>
            <div className="mb-2 flex items-center gap-2">
              <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-white/60">
                {group.label}
              </h3>
              <span className="chip border-white/10 text-white/45">{group.items.length}</span>
            </div>
            <div className="space-y-2">{group.items.map(renderVideoCard)}</div>
          </div>
        ))}
      </div>

      <ContentDetailModal itemId={detailId} onClose={() => setDetailId(null)} />
    </div>
  );
}

// ---------------- Notes ----------------
function NotesTab({ trip, patch }: { trip: Trip; patch: (p: Partial<Trip>) => void }) {
  const [docLabel, setDocLabel] = useState("");
  const [docUrl, setDocUrl] = useState("");
  const addDoc = () => {
    if (!docLabel.trim()) return;
    patch({ docs: [...trip.docs, { id: uid(), label: docLabel.trim(), url: docUrl.trim() || undefined, done: false }] });
    setDocLabel("");
    setDocUrl("");
  };
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="card">
        <h3 className="mb-3 font-display text-base font-semibold text-white">Trip notes</h3>
        <textarea
          className="input min-h-[220px]"
          value={trip.notes || ""}
          onChange={(e) => patch({ notes: e.target.value })}
          placeholder="Ideas, reservations to make, content shot list, reminders..."
        />
      </div>
      <div className="card">
        <h3 className="mb-3 flex items-center gap-2 font-display text-base font-semibold text-white">
          <ListChecks size={16} /> Documents & checklist
        </h3>
        <div className="space-y-1.5">
          {trip.docs.map((d) => (
            <div key={d.id} className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.02] p-2">
              <button
                onClick={() => patch({ docs: trip.docs.map((x) => (x.id === d.id ? { ...x, done: !x.done } : x)) })}
                className={`grid h-5 w-5 place-items-center rounded border ${d.done ? "border-emerald-400 bg-emerald-400/20 text-emerald-300" : "border-white/20 text-transparent"}`}
              >
                ✓
              </button>
              <span className={`flex-1 text-sm ${d.done ? "text-white/40 line-through" : "text-white/80"}`}>{d.label}</span>
              {d.url && (
                <a href={d.url} target="_blank" rel="noopener noreferrer" className="text-cyan-300 hover:underline" onClick={(e) => e.stopPropagation()}>
                  <ExternalLink size={14} />
                </a>
              )}
              <button className="text-white/30 hover:text-rose-400" onClick={() => patch({ docs: trip.docs.filter((x) => x.id !== d.id) })}>
                <Trash2 size={13} />
              </button>
            </div>
          ))}
          {trip.docs.length === 0 && <div className="text-sm text-white/30">No documents yet (passport, visa, insurance...).</div>}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <input className="input flex-1 min-w-[120px]" value={docLabel} onChange={(e) => setDocLabel(e.target.value)} placeholder="e.g. Visa approval" />
          <input className="input flex-1 min-w-[120px]" value={docUrl} onChange={(e) => setDocUrl(e.target.value)} placeholder="Link (optional)" />
          <button className="btn-primary" onClick={addDoc}><Plus size={16} /></button>
        </div>
      </div>
    </div>
  );
}
