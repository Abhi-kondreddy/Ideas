import { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  X,
  Download,
  Upload,
  Link2,
  MapPin,
  Clock,
  Search,
  Repeat,
  Bell,
  Copy,
  Unlink,
  ArrowUpRight,
  CalendarClock,
  Clapperboard,
} from "lucide-react";
import { useStore } from "../store/useStore";
import { pillarById } from "../lib";
import type { CalendarEvent, CalEventKind, CalRecurrence, Pillar } from "../types";

type ViewMode = "month" | "week" | "day" | "agenda";

// Scope lets the same board power the main calendar, the overall production
// calendar (any project), and a single project's calendar.
export type CalScope =
  | { mode: "all" } // everything (unused by nav; kept for completeness)
  | { mode: "creator" } // Creator Studio: events not tied to a production
  | { mode: "production" } // Production Studio: all production events
  | { mode: "project"; productionId: string }; // a single project's calendar

const VIEWS: { id: ViewMode; label: string }[] = [
  { id: "month", label: "Month" },
  { id: "week", label: "Week" },
  { id: "day", label: "Day" },
  { id: "agenda", label: "Agenda" },
];

const KIND_ORDER: CalEventKind[] = ["event", "block", "meeting", "task", "content"];
const kindMeta: Record<CalEventKind, { label: string; color: string; icon: string }> = {
  event: { label: "Event", color: "#a855f7", icon: "📌" },
  block: { label: "Time block", color: "#64748b", icon: "⛶" },
  meeting: { label: "Meeting", color: "#22d3ee", icon: "🤝" },
  task: { label: "Task", color: "#fbbf24", icon: "✅" },
  content: { label: "Content", color: "#34d399", icon: "🎬" },
};

const HOUR_H = 48; // px per hour in week/day grids
const HOURS = Array.from({ length: 24 }, (_, i) => i);
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

// ---- date helpers (local time, no timezone suffix) ----
const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const hm = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const parseDT = (iso: string) => new Date(iso);
const dayKey = (iso: string) => iso.slice(0, 10);
const minutesOf = (iso: string) => {
  const d = parseDT(iso);
  return d.getHours() * 60 + d.getMinutes();
};
const addDays = (d: Date, n: number) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};
const addMonths = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth() + n, 1);
const startOfWeek = (d: Date) => addDays(d, -d.getDay());
const isSameDay = (a: Date, b: Date) => ymd(a) === ymd(b);
const minToHM = (min: number) => `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;
const snap15 = (min: number) => Math.max(0, Math.min(1440, Math.round(min / 15) * 15));
const isoAt = (dateStr: string, min: number) => `${dateStr}T${minToHM(min)}:00`;

// A multi-day event occupies every day from its start day through its end day.
const isMultiDay = (e: CalendarEvent) => dayKey(e.start) !== dayKey(e.end);
const coversDay = (e: CalendarEvent, key: string) =>
  dayKey(e.start) <= key && key <= dayKey(e.end);
const rangeDays = (startYmd: string, endYmd: string): string[] => {
  const out: string[] = [];
  let d = new Date(`${startYmd}T00:00:00`);
  const end = new Date(`${endYmd}T00:00:00`);
  let guard = 0;
  while (d <= end && guard < 400) {
    out.push(ymd(d));
    d = addDays(d, 1);
    guard++;
  }
  return out;
};

const shortDate = (d: Date) => d.toLocaleDateString("default", { month: "short", day: "numeric" });
const fmtTimeRange = (e: CalendarEvent) => {
  const s = parseDT(e.start);
  const en = parseDT(e.end);
  if (e.allDay) {
    return isMultiDay(e) ? `${shortDate(s)} → ${shortDate(en)}` : "All day";
  }
  if (isMultiDay(e)) return `${shortDate(s)} ${hm(s)} → ${shortDate(en)} ${hm(en)}`;
  return `${hm(s)} – ${hm(en)}`;
};

const eventColor = (e: CalendarEvent, pillars: Pillar[]) =>
  e.color || pillarById(pillars, e.pillarId)?.color || kindMeta[e.kind].color;

const localISO = (d: Date) =>
  `${ymd(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;

// ---- recurrence ----
const REMINDER_PRESETS: { min: number; label: string }[] = [
  { min: 0, label: "At start" },
  { min: 10, label: "10 min" },
  { min: 30, label: "30 min" },
  { min: 60, label: "1 hour" },
  { min: 1440, label: "1 day" },
];

const advanceByFreq = (d: Date, freq: CalRecurrence["freq"], interval: number) => {
  const x = new Date(d);
  if (freq === "daily") x.setDate(x.getDate() + interval);
  else if (freq === "weekly") x.setDate(x.getDate() + 7 * interval);
  else x.setMonth(x.getMonth() + interval);
  return x;
};

const recurrenceLabel = (r?: CalRecurrence) => {
  if (!r) return "Does not repeat";
  const n = r.interval && r.interval > 1 ? `${r.interval} ` : "";
  const unit = r.freq === "daily" ? "day" : r.freq === "weekly" ? "week" : "month";
  const base = `Every ${n}${unit}${r.interval && r.interval > 1 ? "s" : ""}`;
  if (r.until) return `${base} until ${r.until}`;
  if (r.count) return `${base}, ${r.count}x`;
  return base;
};

// Expand a stored event into concrete occurrences overlapping [winStart, winEnd].
// Non-recurring events are returned as-is when they intersect the window.
const expandEvent = (e: CalendarEvent, winStart: string, winEnd: string): CalendarEvent[] => {
  if (!e.recurrence) {
    return dayKey(e.end) >= winStart && dayKey(e.start) <= winEnd ? [e] : [];
  }
  const { freq, interval = 1, until, count } = e.recurrence;
  const durMs = parseDT(e.end).getTime() - parseDT(e.start).getTime();
  const out: CalendarEvent[] = [];
  const winEndDate = new Date(`${winEnd}T23:59:59`);
  let occStart = parseDT(e.start);
  let n = 0;
  const cap = 500;
  while (n < (count ?? Infinity) && out.length < cap) {
    const occYmd = ymd(occStart);
    if (until && occYmd > until) break;
    if (occStart > winEndDate) break;
    const occEnd = new Date(occStart.getTime() + durMs);
    if (ymd(occEnd) >= winStart) {
      out.push({
        ...e,
        id: `${e.id}::${occYmd}`,
        seriesId: e.id,
        start: localISO(occStart),
        end: localISO(occEnd),
      });
    }
    occStart = advanceByFreq(occStart, freq, interval);
    n++;
  }
  return out;
};

// Assign side-by-side columns to overlapping timed events within one day.
interface Positioned {
  e: CalendarEvent;
  startMin: number;
  endMin: number;
  col: number;
  cols: number;
}
const layoutDay = (
  items: { e: CalendarEvent; startMin: number; endMin: number }[]
): Positioned[] => {
  const sorted = [...items].sort((a, b) => a.startMin - b.startMin || a.endMin - b.endMin);
  const result: Positioned[] = [];
  let cluster: Positioned[] = [];
  let colEnds: number[] = [];
  const flush = () => {
    const cols = colEnds.length || 1;
    for (const p of cluster) p.cols = cols;
    cluster = [];
    colEnds = [];
  };
  for (const it of sorted) {
    const clusterMaxEnd = cluster.length ? Math.max(...cluster.map((c) => c.endMin)) : -1;
    if (cluster.length && it.startMin >= clusterMaxEnd) flush();
    let col = colEnds.findIndex((end) => end <= it.startMin);
    if (col === -1) {
      col = colEnds.length;
      colEnds.push(it.endMin);
    } else {
      colEnds[col] = it.endMin;
    }
    const p: Positioned = { ...it, col, cols: 1 };
    cluster.push(p);
    result.push(p);
  }
  flush();
  return result;
};

// ---- iCal (.ics) ----
const icsEscape = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
const icsDate = (iso: string, allDay: boolean) => {
  const d = parseDT(iso);
  const base = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
  return allDay ? base : `${base}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
};
const toRRule = (r: CalRecurrence) => {
  const parts = [`FREQ=${r.freq.toUpperCase()}`, `INTERVAL=${r.interval || 1}`];
  if (r.count) parts.push(`COUNT=${r.count}`);
  if (r.until) parts.push(`UNTIL=${r.until.replace(/-/g, "")}`);
  return parts.join(";");
};
const exportICS = (events: CalendarEvent[]) => {
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Creator OS//Calendar//EN", "CALSCALE:GREGORIAN"];
  for (const e of events) {
    lines.push("BEGIN:VEVENT");
    lines.push(`UID:${e.id}@creator-os`);
    lines.push(`DTSTAMP:${icsDate(new Date().toISOString(), false)}`);
    if (e.allDay) {
      lines.push(`DTSTART;VALUE=DATE:${icsDate(e.start, true)}`);
      lines.push(`DTEND;VALUE=DATE:${icsDate(e.end, true)}`);
    } else {
      lines.push(`DTSTART:${icsDate(e.start, false)}`);
      lines.push(`DTEND:${icsDate(e.end, false)}`);
    }
    lines.push(`SUMMARY:${icsEscape(e.title)}`);
    if (e.location) lines.push(`LOCATION:${icsEscape(e.location)}`);
    if (e.notes) lines.push(`DESCRIPTION:${icsEscape(e.notes)}`);
    if (e.recurrence) lines.push(`RRULE:${toRRule(e.recurrence)}`);
    lines.push("END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
};
const parseICSDate = (raw: string): { iso: string; allDay: boolean } => {
  const v = raw.trim();
  if (/^\d{8}$/.test(v)) {
    return { iso: `${v.slice(0, 4)}-${v.slice(4, 6)}-${v.slice(6, 8)}T00:00:00`, allDay: true };
  }
  const m = v.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})?/);
  if (m) return { iso: `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6] || "00"}`, allDay: false };
  return { iso: new Date().toISOString().slice(0, 19), allDay: false };
};
const importICS = (text: string) => {
  const out: Omit<CalendarEvent, "id" | "number" | "createdAt" | "updatedAt" | "source">[] = [];
  const blocks = text.split(/BEGIN:VEVENT/).slice(1);
  for (const b of blocks) {
    const body = b.split(/END:VEVENT/)[0];
    const props: Record<string, string> = {};
    for (const rawLine of body.split(/\r?\n/)) {
      const idx = rawLine.indexOf(":");
      if (idx === -1) continue;
      const keyPart = rawLine.slice(0, idx).split(";")[0].trim().toUpperCase();
      const value = rawLine.slice(idx + 1).trim();
      if (keyPart) props[keyPart] = value;
    }
    if (!props.DTSTART) continue;
    const s = parseICSDate(props.DTSTART);
    const en = props.DTEND ? parseICSDate(props.DTEND) : s;
    out.push({
      title: (props.SUMMARY || "Imported event").replace(/\\,/g, ",").replace(/\\;/g, ";").replace(/\\n/g, "\n"),
      kind: "event",
      start: s.iso,
      end: en.iso,
      allDay: s.allDay,
      location: props.LOCATION || undefined,
      notes: props.DESCRIPTION ? props.DESCRIPTION.replace(/\\n/g, "\n") : undefined,
      links: {},
    });
  }
  return out;
};

const download = (name: string, text: string, mime: string) => {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
};

// ---- editor draft ----
interface Draft {
  id: string | null;
  title: string;
  kind: CalEventKind;
  allDay: boolean;
  start: string; // ISO
  end: string; // ISO
  color?: string;
  location?: string;
  notes?: string;
  pillarId?: string;
  links: { contentId?: string; postId?: string };
  recurrence?: CalRecurrence;
  reminders: number[];
  source: "manual" | "auto";
  productionId?: string;
}

const draftFromEvent = (e: CalendarEvent): Draft => ({
  id: e.id,
  title: e.title,
  kind: e.kind,
  allDay: e.allDay,
  start: e.start,
  end: e.end,
  color: e.color,
  location: e.location,
  notes: e.notes,
  pillarId: e.pillarId,
  links: { contentId: e.links?.contentId, postId: e.links?.postId },
  recurrence: e.recurrence,
  reminders: e.reminders || [],
  source: e.source,
  productionId: e.productionId,
});

const newDraft = (
  start: string,
  end: string,
  allDay: boolean,
  productionId?: string
): Draft => ({
  id: null,
  title: "",
  kind: "event",
  allDay,
  start,
  end,
  links: {},
  reminders: [],
  source: "manual",
  productionId,
});

export default function Calendar() {
  // The Calendar menu item is scoped to whichever app is active.
  const activeApp = useStore((s) => s.activeApp);
  const scope: CalScope =
    activeApp === "production" ? { mode: "production" } : { mode: "creator" };
  return <CalendarBoard scope={scope} />;
}

export function CalendarBoard({ scope = { mode: "all" } }: { scope?: CalScope }) {
  const allCalendar = useStore((s) => s.calendar);
  const posts = useStore((s) => s.posts);
  const content = useStore((s) => s.content);
  const trips = useStore((s) => s.trips);
  const collaborations = useStore((s) => s.collaborations);
  const productions = useStore((s) => s.productions);
  const pillars = useStore((s) => s.pillars);

  // Base set of events this board is responsible for, per scope.
  const calendar = useMemo(() => {
    if (scope.mode === "project")
      return allCalendar.filter((e) => e.productionId === scope.productionId);
    if (scope.mode === "production") return allCalendar.filter((e) => e.productionId);
    if (scope.mode === "creator") return allCalendar.filter((e) => !e.productionId);
    return allCalendar;
  }, [allCalendar, scope]);
  const scopedProductionId = scope.mode === "project" ? scope.productionId : undefined;
  // Only the in-detail project calendar is "embedded" (no page header). The
  // app-level Calendar pages keep their header; full JSON backup/restore is only
  // offered on the global "all" view since it replaces the entire calendar.
  const embedded = scope.mode === "project";
  const fullBackup = scope.mode === "all";
  const addEvent = useStore((s) => s.addEvent);
  const updateEvent = useStore((s) => s.updateEvent);
  const removeEvent = useStore((s) => s.removeEvent);
  const moveEvent = useStore((s) => s.moveEvent);
  const detachEvent = useStore((s) => s.detachEvent);
  const duplicateEvent = useStore((s) => s.duplicateEvent);
  const syncAutoEvents = useStore((s) => s.syncAutoEvents);
  const exportCalendar = useStore((s) => s.exportCalendar);
  const importCalendar = useStore((s) => s.importCalendar);
  const setPage = useStore((s) => s.setPage);

  const [view, setView] = useState<ViewMode>("month");
  const [cursor, setCursor] = useState(() => new Date());
  const [draft, setDraft] = useState<Draft | null>(null);
  const [query, setQuery] = useState("");
  const [filterPillar, setFilterPillar] = useState("");
  const [hiddenKinds, setHiddenKinds] = useState<Set<CalEventKind>>(new Set());
  const fileRef = useRef<HTMLInputElement>(null);
  const icsRef = useRef<HTMLInputElement>(null);
  const notifiedRef = useRef<Set<string>>(new Set());

  // Reflect published posts, scheduled content, trips, and shoot days automatically.
  useEffect(() => {
    syncAutoEvents();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [posts, content, trips, collaborations, productions]);

  // The visible date window depends on the active view (recurring events are
  // expanded into this window only).
  const [winStart, winEnd] = useMemo<[string, string]>(() => {
    if (view === "month") {
      const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
      const last = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0);
      return [ymd(addDays(startOfWeek(first), 0)), ymd(addDays(last, 7))];
    }
    if (view === "week") {
      const s = startOfWeek(cursor);
      return [ymd(s), ymd(addDays(s, 6))];
    }
    if (view === "day") return [ymd(cursor), ymd(cursor)];
    // agenda: wide window that still covers all concrete events
    const days = calendar.map((e) => dayKey(e.start));
    const earliest = days.length ? days.reduce((m, d) => (d < m ? d : m)) : ymd(new Date());
    const today = ymd(new Date());
    return [earliest < today ? earliest : today, ymd(addDays(new Date(), 365))];
  }, [view, cursor, calendar]);

  const q = query.trim().toLowerCase();
  const visible = useMemo(() => {
    const expanded = calendar.flatMap((e) => expandEvent(e, winStart, winEnd));
    return expanded.filter(
      (e) =>
        !hiddenKinds.has(e.kind) &&
        (!filterPillar || e.pillarId === filterPillar) &&
        (!q ||
          e.title.toLowerCase().includes(q) ||
          (e.location || "").toLowerCase().includes(q) ||
          (e.notes || "").toLowerCase().includes(q))
    );
  }, [calendar, winStart, winEnd, hiddenKinds, filterPillar, q]);

  // Reminder notifications while the app is open.
  useEffect(() => {
    const tick = () => {
      if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
      const now = Date.now();
      const soon = ymd(addDays(new Date(), 2));
      const today = ymd(new Date());
      for (const master of calendar) {
        for (const occ of expandEvent(master, today, soon)) {
          if (occ.allDay || !occ.reminders?.length) continue;
          for (const min of occ.reminders) {
            const fireAt = parseDT(occ.start).getTime() - min * 60000;
            const key = `${occ.id}:${min}`;
            if (now >= fireAt && now < fireAt + 60000 && !notifiedRef.current.has(key)) {
              notifiedRef.current.add(key);
              new Notification(occ.title, {
                body: `${min === 0 ? "Starting now" : `In ${min} min`} · ${fmtTimeRange(occ)}`,
              });
            }
          }
        }
      }
    };
    tick();
    const t = setInterval(tick, 30000);
    return () => clearInterval(t);
  }, [calendar]);

  const toggleKind = (k: CalEventKind) =>
    setHiddenKinds((prev) => {
      const next = new Set(prev);
      next.has(k) ? next.delete(k) : next.add(k);
      return next;
    });

  const rangeLabel = useMemo(() => {
    if (view === "month")
      return cursor.toLocaleString("default", { month: "long", year: "numeric" });
    if (view === "day")
      return cursor.toLocaleDateString("default", {
        weekday: "long",
        month: "long",
        day: "numeric",
      });
    if (view === "week") {
      const s = startOfWeek(cursor);
      const e = addDays(s, 6);
      return `${s.toLocaleDateString("default", { month: "short", day: "numeric" })} – ${e.toLocaleDateString("default", { month: "short", day: "numeric", year: "numeric" })}`;
    }
    return "Upcoming";
  }, [view, cursor]);

  const nav = (dir: -1 | 1) => {
    if (view === "month") setCursor((c) => addMonths(c, dir));
    else if (view === "week") setCursor((c) => addDays(c, dir * 7));
    else if (view === "day") setCursor((c) => addDays(c, dir));
    else setCursor((c) => addDays(c, dir * 7));
  };

  const openNew = (start: string, end: string, allDay: boolean) => {
    setDraft(newDraft(start, end, allDay, scopedProductionId));
  };
  // Editing a recurring occurrence edits its master series.
  const openEdit = (e: CalendarEvent) => {
    const master = e.seriesId ? calendar.find((x) => x.id === e.seriesId) ?? e : e;
    setDraft(draftFromEvent(master));
  };

  const saveDraft = () => {
    if (!draft) return;
    const title = draft.title.trim() || "Untitled";
    let start = draft.start;
    let end = draft.end;
    if (end < start) end = start;
    const payload = {
      title,
      kind: draft.kind,
      allDay: draft.allDay,
      start,
      end,
      color: draft.color,
      location: draft.location,
      notes: draft.notes,
      pillarId: draft.pillarId,
      recurrence: draft.recurrence,
      reminders: draft.reminders,
      productionId: draft.productionId,
      links: {
        contentId: draft.links.contentId || undefined,
        postId: draft.links.postId || undefined,
      },
    };
    if (draft.reminders.length && typeof Notification !== "undefined" && Notification.permission === "default") {
      Notification.requestPermission();
    }
    if (draft.id) updateEvent(draft.id, payload);
    else addEvent(payload);
    setDraft(null);
  };

  // Duplicate an event, then move the copy (used for Alt-drag).
  const copyTo = (id: string, start: string, end: string) => {
    const newId = duplicateEvent(id);
    if (newId) moveEvent(newId, start, end);
  };

  const navigateToLink = (page: "content" | "posts") => {
    setDraft(null);
    setPage(page);
  };

  const onImportICS = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = importICS(String(reader.result));
        if (!parsed.length) {
          alert("No events found in that .ics file.");
          return;
        }
        parsed.forEach((e) => addEvent(e));
        alert(`Imported ${parsed.length} event(s) from iCal.`);
      } catch {
        alert("Could not parse that .ics file.");
      }
    };
    reader.readAsText(file);
  };

  const onImportFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const events: CalendarEvent[] = Array.isArray(parsed)
          ? parsed
          : Array.isArray(parsed?.calendar)
          ? parsed.calendar
          : [];
        if (!events.length) {
          alert("No calendar events found in that file.");
          return;
        }
        if (confirm(`Import ${events.length} event(s)? This replaces the current calendar for this profile.`)) {
          importCalendar(events);
        }
      } catch {
        alert("Could not read that file — invalid JSON.");
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {embedded ? (
          <div />
        ) : (
          <div>
            <h1 className="font-display text-3xl font-bold text-white">Calendar</h1>
            <p className="mt-1 text-white/50">
              {scope.mode === "production"
                ? "Shoot days and events across your productions."
                : "Plan, block time, and track what ships."}
            </p>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onImportFile(f);
              e.target.value = "";
            }}
          />
          <input
            ref={icsRef}
            type="file"
            accept=".ics,text/calendar"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onImportICS(f);
              e.target.value = "";
            }}
          />
          {fullBackup && (
            <>
              <button className="btn-ghost !px-2.5" title="Export calendar JSON backup" onClick={exportCalendar}>
                <Download size={16} />
              </button>
              <button className="btn-ghost !px-2.5" title="Import calendar JSON backup" onClick={() => fileRef.current?.click()}>
                <Upload size={16} />
              </button>
            </>
          )}
          <button
            className="btn-ghost !py-1.5 !text-xs"
            title="Export to iCal (.ics)"
            onClick={() => download(`calendar_${ymd(new Date())}.ics`, exportICS(calendar), "text/calendar")}
          >
            <CalendarClock size={15} /> .ics
          </button>
          {fullBackup && (
            <button className="btn-ghost !py-1.5 !text-xs" title="Import .ics file" onClick={() => icsRef.current?.click()}>
              <Upload size={15} /> .ics
            </button>
          )}
          <button
            className="btn-primary"
            onClick={() => {
              const d = view === "month" || view === "agenda" ? new Date() : cursor;
              const base = ymd(d);
              openNew(isoAt(base, 540), isoAt(base, 600), false); // 9:00–10:00
            }}
          >
            <Plus size={16} /> New Event
          </button>
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button className="btn-ghost !px-2.5" onClick={() => nav(-1)}>
            <ChevronLeft size={18} />
          </button>
          <button className="btn-ghost !py-1.5 !text-xs" onClick={() => setCursor(new Date())}>
            Today
          </button>
          <button className="btn-ghost !px-2.5" onClick={() => nav(1)}>
            <ChevronRight size={18} />
          </button>
          <span className="ml-1 min-w-[180px] font-display font-semibold text-white">
            {rangeLabel}
          </span>
        </div>
        <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-white/[0.03] p-1">
          {VIEWS.map((v) => (
            <button
              key={v.id}
              onClick={() => setView(v.id)}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                view === v.id
                  ? "bg-gradient-to-r from-fuchsia-500/30 to-cyan-400/20 text-white"
                  : "text-white/55 hover:text-white"
              }`}
            >
              {v.label}
            </button>
          ))}
        </div>
      </div>

      {/* Filter + legend */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[200px] flex-1">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/30" />
          <input
            className="input !pl-9"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search events..."
            aria-label="Search events"
          />
        </div>
        <select
          className="input w-auto"
          value={filterPillar}
          onChange={(e) => setFilterPillar(e.target.value)}
          aria-label="Filter by pillar"
        >
          <option value="">All pillars</option>
          {pillars.map((p) => (
            <option key={p.id} value={p.id}>
              {p.icon} {p.name}
            </option>
          ))}
        </select>
        <div className="flex flex-wrap items-center gap-1.5">
          {KIND_ORDER.map((k) => {
            const km = kindMeta[k];
            const on = !hiddenKinds.has(k);
            return (
              <button
                key={k}
                onClick={() => toggleKind(k)}
                aria-pressed={on}
                title={`${on ? "Hide" : "Show"} ${km.label}`}
                className="inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[11px] font-medium transition"
                style={
                  on
                    ? { borderColor: `${km.color}66`, background: `${km.color}22`, color: km.color }
                    : { borderColor: "rgba(255,255,255,0.08)", color: "rgba(255,255,255,0.35)" }
                }
              >
                <span className="h-2 w-2 rounded-full" style={{ background: on ? km.color : "#555" }} />
                {km.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Views */}
      {view === "month" && (
        <MonthView
          cursor={cursor}
          calendar={visible}
          pillars={pillars}
          onDaySingleClick={(d) => openNew(isoAt(d, 540), isoAt(d, 600), false)}
          onDayDoubleClick={(d) => {
            setCursor(parseDT(`${d}T00:00:00`));
            setView("day");
          }}
          onEventClick={openEdit}
        />
      )}
      {(view === "week" || view === "day") && (
        <WeekDayView
          cursor={cursor}
          days={view === "week" ? 7 : 1}
          calendar={visible}
          pillars={pillars}
          onCreate={openNew}
          onEventClick={openEdit}
          onMove={moveEvent}
          onResize={(id, end) => updateEvent(id, { end })}
          onCopy={copyTo}
        />
      )}
      {view === "agenda" && (
        <AgendaView calendar={visible} pillars={pillars} onEventClick={openEdit} />
      )}

      {/* Event editor */}
      <AnimatePresence>
        {draft && (
          <EventEditor
            draft={draft}
            setDraft={setDraft}
            pillars={pillars}
            content={content}
            posts={posts}
            productions={productions.map((p) => ({ id: p.id, title: p.title }))}
            showProjectPicker={scope.mode !== "project"}
            onClose={() => setDraft(null)}
            onSave={saveDraft}
            onNavigate={navigateToLink}
            conflicts={
              draft.id
                ? calendar.filter(
                    (e) =>
                      e.id !== draft.id &&
                      !e.allDay &&
                      !draft.allDay &&
                      e.start < draft.end &&
                      draft.start < e.end
                  )
                : []
            }
            onDetach={
              draft.id && draft.source === "auto"
                ? () => {
                    detachEvent(draft.id as string);
                    setDraft({ ...draft, source: "manual" });
                  }
                : undefined
            }
            onDuplicate={
              draft.id
                ? () => {
                    const id = duplicateEvent(draft.id as string);
                    setDraft(null);
                    const created = useStore.getState().calendar.find((x) => x.id === id);
                    if (created) setDraft(draftFromEvent(created));
                  }
                : undefined
            }
            onDelete={
              draft.id
                ? () => {
                    const isSeries = !!draft.recurrence;
                    if (confirm(isSeries ? "Delete this entire recurring series?" : "Delete this event?")) {
                      removeEvent(draft.id as string);
                      setDraft(null);
                    }
                  }
                : undefined
            }
          />
        )}
      </AnimatePresence>
    </div>
  );
}

// ---------------- Month ----------------
function MonthView({
  cursor,
  calendar,
  pillars,
  onDaySingleClick,
  onDayDoubleClick,
  onEventClick,
}: {
  cursor: Date;
  calendar: CalendarEvent[];
  pillars: Pillar[];
  onDaySingleClick: (ymd: string) => void;
  onDayDoubleClick: (ymd: string) => void;
  onEventClick: (e: CalendarEvent) => void;
}) {
  const month = cursor.getMonth();
  const todayYmd = ymd(new Date());
  const clickTimer = useRef<number | null>(null);
  // Six-week grid starting on the Sunday of the first week (shows adjacent days).
  const gridStart = startOfWeek(new Date(cursor.getFullYear(), cursor.getMonth(), 1));
  const cells = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));

  const byDay = useMemo(() => {
    const map: Record<string, CalendarEvent[]> = {};
    for (const e of calendar) {
      for (const k of rangeDays(dayKey(e.start), dayKey(e.end))) {
        (map[k] ||= []).push(e);
      }
    }
    for (const k of Object.keys(map))
      map[k].sort((a, b) => (a.allDay === b.allDay ? a.start.localeCompare(b.start) : a.allDay ? -1 : 1));
    return map;
  }, [calendar]);

  return (
    <div className="card">
      <div className="mb-2 grid grid-cols-7 gap-2 text-center text-[11px] font-semibold uppercase tracking-wider text-white/40">
        {WEEKDAYS.map((d) => (
          <div key={d}>{d}</div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-2">
        {cells.map((d, i) => {
          const key = ymd(d);
          const items = byDay[key] || [];
          const isToday = key === todayYmd;
          const inMonth = d.getMonth() === month;
          return (
            <button
              key={i}
              onClick={() => {
                if (clickTimer.current) window.clearTimeout(clickTimer.current);
                clickTimer.current = window.setTimeout(() => {
                  onDaySingleClick(key);
                }, 220);
              }}
              onDoubleClick={() => {
                if (clickTimer.current) {
                  window.clearTimeout(clickTimer.current);
                  clickTimer.current = null;
                }
                onDayDoubleClick(key);
              }}
              className={`min-h-[104px] rounded-xl border p-2 text-left transition hover:border-white/25 ${
                isToday
                  ? "border-violet-400/50 bg-violet-500/10"
                  : inMonth
                  ? "border-white/10 bg-white/[0.02]"
                  : "border-white/[0.06] bg-white/[0.01] opacity-55"
              }`}
            >
              <div className={`mb-1 text-xs font-semibold ${isToday ? "text-violet-300" : inMonth ? "text-white/50" : "text-white/30"}`}>
                {d.getDate()}
              </div>
              <div className="space-y-1">
                {items.slice(0, 3).map((e) => {
                  const c = eventColor(e, pillars);
                  return (
                    <div
                      key={e.id}
                      onClick={(ev) => {
                        ev.stopPropagation();
                        onEventClick(e);
                      }}
                      className="truncate rounded-md px-1.5 py-0.5 text-[10px] font-medium"
                      style={{ background: `${c}22`, color: c }}
                      title={`${e.title} · ${fmtTimeRange(e)}`}
                    >
                      {e.recurrence ? "🔁 " : ""}{kindMeta[e.kind].icon} {e.title}
                    </div>
                  );
                })}
                {items.length > 3 && (
                  <div className="text-[10px] text-white/40">+{items.length - 3} more</div>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ---------------- Week / Day ----------------
interface DragState {
  type: "create" | "move" | "resize";
  grid: HTMLElement; // the columns container
  startDayIdx: number;
  dayIdx: number;
  startMin: number;
  curMin: number;
  grabMin?: number;
  id?: string;
  ev?: CalendarEvent;
  origStartMin?: number;
  origEndMin?: number;
  copy?: boolean;
}

function WeekDayView({
  cursor,
  days,
  calendar,
  pillars,
  onCreate,
  onEventClick,
  onMove,
  onResize,
  onCopy,
}: {
  cursor: Date;
  days: 1 | 7;
  calendar: CalendarEvent[];
  pillars: Pillar[];
  onCreate: (start: string, end: string, allDay: boolean) => void;
  onEventClick: (e: CalendarEvent) => void;
  onMove: (id: string, start: string, end: string) => void;
  onResize: (id: string, end: string) => void;
  onCopy: (id: string, start: string, end: string) => void;
}) {
  const base = days === 7 ? startOfWeek(cursor) : cursor;
  const dayList = Array.from({ length: days }, (_, i) => addDays(base, i));
  const dragRef = useRef<DragState | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [, force] = useState(0);
  const rerender = () => force((n) => n + 1);
  const [nowMin, setNowMin] = useState(() => {
    const n = new Date();
    return n.getHours() * 60 + n.getMinutes();
  });

  useEffect(() => {
    const t = setInterval(() => {
      const n = new Date();
      setNowMin(n.getHours() * 60 + n.getMinutes());
    }, 60000);
    return () => clearInterval(t);
  }, []);

  // Auto-scroll to ~8am so the working day is visible.
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 8 * HOUR_H;
  }, [days, cursor]);

  const yToMin = (clientY: number) => {
    const rect = gridRef.current!.getBoundingClientRect();
    return snap15(((clientY - rect.top) / HOUR_H) * 60);
  };
  const xToDayIdx = (clientX: number) => {
    const rect = gridRef.current!.getBoundingClientRect();
    const w = rect.width / days;
    return Math.max(0, Math.min(days - 1, Math.floor((clientX - rect.left) / w)));
  };

  const endDrag = () => {
    const d = dragRef.current;
    dragRef.current = null;
    window.removeEventListener("pointermove", onWinMove);
    window.removeEventListener("pointerup", onWinUp);
    if (!d) return;
    if (d.type === "create") {
      const dateStr = ymd(dayList[d.startDayIdx]);
      const a = Math.min(d.startMin, d.curMin);
      const b = Math.max(d.startMin, d.curMin);
      onCreate(isoAt(dateStr, a), isoAt(dateStr, b === a ? Math.min(1440, a + 60) : b), false);
    } else if (d.type === "move" && d.id) {
      const dur = (d.origEndMin ?? 0) - (d.origStartMin ?? 0);
      const delta = d.curMin - (d.grabMin ?? d.startMin);
      const newStart = Math.max(0, Math.min(1440 - dur, (d.origStartMin ?? 0) + delta));
      const dateStr = ymd(dayList[d.dayIdx]);
      const movedDay = dateStr !== ymd(dayList[d.startDayIdx]);
      if (delta !== 0 || movedDay) {
        const s = isoAt(dateStr, newStart);
        const e = isoAt(dateStr, newStart + dur);
        if (d.copy) onCopy(d.id, s, e);
        else onMove(d.id, s, e);
      }
    } else if (d.type === "resize" && d.id) {
      const newEnd = Math.max((d.origStartMin ?? 0) + 15, d.curMin);
      if (newEnd !== (d.origEndMin ?? 0)) onResize(d.id, isoAt(ymd(dayList[d.dayIdx]), newEnd));
    }
    rerender();
  };
  const onWinMove = (e: PointerEvent) => {
    const d = dragRef.current;
    if (!d) return;
    d.curMin = yToMin(e.clientY);
    d.copy = e.altKey;
    if (d.type === "move") d.dayIdx = xToDayIdx(e.clientX);
    rerender();
  };
  const onWinUp = () => endDrag();

  const beginColumnCreate = (e: React.PointerEvent<HTMLDivElement>, dayIdx: number) => {
    if (e.button !== 0) return;
    const min = yToMin(e.clientY);
    dragRef.current = { type: "create", grid: gridRef.current!, startDayIdx: dayIdx, dayIdx, startMin: min, curMin: min };
    window.addEventListener("pointermove", onWinMove);
    window.addEventListener("pointerup", onWinUp);
    rerender();
  };
  const beginMove = (e: React.PointerEvent, ev: CalendarEvent, dayIdx: number) => {
    e.stopPropagation();
    if (e.button !== 0) return;
    const grab = yToMin(e.clientY);
    dragRef.current = {
      type: "move",
      grid: gridRef.current!,
      startDayIdx: dayIdx,
      dayIdx,
      startMin: minutesOf(ev.start),
      curMin: grab,
      grabMin: grab,
      id: ev.id,
      ev,
      origStartMin: minutesOf(ev.start),
      origEndMin: minutesOf(ev.end),
    };
    window.addEventListener("pointermove", onWinMove);
    window.addEventListener("pointerup", onWinUp);
  };
  const beginResize = (e: React.PointerEvent, ev: CalendarEvent, dayIdx: number) => {
    e.stopPropagation();
    if (e.button !== 0) return;
    dragRef.current = {
      type: "resize",
      grid: gridRef.current!,
      startDayIdx: dayIdx,
      dayIdx,
      startMin: minutesOf(ev.start),
      curMin: minutesOf(ev.end),
      id: ev.id,
      ev,
      origStartMin: minutesOf(ev.start),
      origEndMin: minutesOf(ev.end),
    };
    window.addEventListener("pointermove", onWinMove);
    window.addEventListener("pointerup", onWinUp);
  };

  const drag = dragRef.current;
  const todayYmd = ymd(new Date());

  return (
    <div className="card overflow-hidden">
      {/* All-day row */}
      <div className="mb-2 flex border-b border-white/10 pb-2">
        <div className="w-14 shrink-0" />
        <div className="grid flex-1" style={{ gridTemplateColumns: `repeat(${days}, minmax(0, 1fr))` }}>
          {dayList.map((d) => {
            const key = ymd(d);
            const allDayEvents = calendar.filter((e) => e.allDay && coversDay(e, key));
            const isToday = key === todayYmd;
            return (
              <div key={key} className="px-1">
                <div className={`mb-1 text-center text-xs font-semibold ${isToday ? "text-violet-300" : "text-white/50"}`}>
                  {WEEKDAYS[d.getDay()]} {d.getDate()}
                </div>
                <div className="space-y-1">
                  {allDayEvents.map((e) => {
                    const c = eventColor(e, pillars);
                    return (
                      <div
                        key={e.id}
                        onClick={() => onEventClick(e)}
                        className="cursor-pointer truncate rounded-md px-1.5 py-0.5 text-[10px] font-medium"
                        style={{ background: `${c}22`, color: c }}
                        title={e.title}
                      >
                        {e.recurrence ? "🔁 " : ""}{kindMeta[e.kind].icon} {e.title}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Time grid */}
      <div ref={scrollRef} className="flex max-h-[560px] overflow-y-auto">
        <div className="w-14 shrink-0">
          {HOURS.map((h) => (
            <div key={h} className="relative text-right" style={{ height: HOUR_H }}>
              <span className="absolute -top-1.5 right-2 text-[10px] text-white/35">
                {h === 0 ? "" : `${pad(h)}:00`}
              </span>
            </div>
          ))}
        </div>
        <div ref={gridRef} className="grid flex-1" style={{ gridTemplateColumns: `repeat(${days}, minmax(0, 1fr))` }}>
          {dayList.map((d, dayIdx) => {
            const key = ymd(d);
            const movingId = drag?.type === "move" ? drag.id : undefined;
            const timed = calendar.filter((e) => !e.allDay && coversDay(e, key));
            const dayItems = timed
              .filter((e) => e.id !== movingId)
              .map((e) => ({
                e,
                startMin: dayKey(e.start) === key ? minutesOf(e.start) : 0,
                endMin: dayKey(e.end) === key ? minutesOf(e.end) : 1440,
              }));
            const positioned = layoutDay(dayItems);
            const isToday = key === todayYmd;

            // Ghost preview for a move landing on this day.
            let ghost: { top: number; height: number } | null = null;
            if (drag?.type === "move" && drag.ev && drag.dayIdx === dayIdx) {
              const dur = (drag.origEndMin ?? 0) - (drag.origStartMin ?? 0);
              const ns = Math.max(0, Math.min(1440 - dur, (drag.origStartMin ?? 0) + (drag.curMin - (drag.grabMin ?? drag.startMin))));
              ghost = { top: (ns / 60) * HOUR_H, height: Math.max(18, (dur / 60) * HOUR_H) };
            }

            return (
              <div
                key={key}
                className="relative border-l border-white/10"
                style={{ height: HOUR_H * 24 }}
                onPointerDown={(e) => beginColumnCreate(e, dayIdx)}
              >
                {HOURS.map((h) => (
                  <div key={h} className="border-b border-white/[0.06]" style={{ height: HOUR_H }} />
                ))}

                {isToday && (
                  <div
                    className="pointer-events-none absolute left-0 right-0 z-20 flex items-center"
                    style={{ top: (nowMin / 60) * HOUR_H }}
                  >
                    <span className="h-2 w-2 rounded-full bg-rose-400" />
                    <span className="h-px flex-1 bg-rose-400/70" />
                  </div>
                )}

                {drag?.type === "create" && drag.startDayIdx === dayIdx && (
                  <div
                    className="pointer-events-none absolute left-1 right-1 z-30 rounded-lg border border-violet-300/50 bg-violet-500/20"
                    style={{
                      top: (Math.min(drag.startMin, drag.curMin) / 60) * HOUR_H,
                      height: Math.max(12, (Math.abs(drag.curMin - drag.startMin) / 60) * HOUR_H),
                    }}
                  />
                )}

                {ghost && (
                  <div
                    className="pointer-events-none absolute left-1 right-1 z-30 rounded-lg border-2 border-dashed border-violet-300/70 bg-violet-500/20"
                    style={{ top: ghost.top, height: ghost.height }}
                  >
                    <div className="px-1.5 py-0.5 text-[10px] font-semibold text-violet-200">
                      {drag?.copy ? "Copy" : "Move"}: {minToHM(Math.round((ghost.top / HOUR_H) * 60))}
                    </div>
                  </div>
                )}

                {positioned.map((p) => {
                  const e = p.e;
                  const multi = isMultiDay(e);
                  const draggable = !multi && !e.seriesId; // occurrences/multi-day edit via panel
                  let startMin = p.startMin;
                  let endMin = p.endMin;
                  if (drag?.type === "resize" && drag.id === e.id) {
                    endMin = Math.max((drag.origStartMin ?? 0) + 15, drag.curMin);
                  }
                  const c = eventColor(e, pillars);
                  const continues = multi && dayKey(e.end) !== key;
                  const leftPct = (p.col / p.cols) * 100;
                  const widthPct = (1 / p.cols) * 100;
                  return (
                    <div
                      key={e.id}
                      onPointerDown={(ev) => {
                        if (draggable) beginMove(ev, e, dayIdx);
                        // Non-draggable (recurring/multi-day) events must still
                        // swallow pointer-down so it doesn't start a "create" drag
                        // on the column underneath.
                        else ev.stopPropagation();
                      }}
                      onClick={(ev) => {
                        ev.stopPropagation();
                        if (drag?.id !== e.id) onEventClick(e);
                      }}
                      className={`absolute z-10 overflow-hidden rounded-lg border px-1.5 py-0.5 text-[10px] ${e.kind === "block" ? "opacity-80" : ""}`}
                      style={{
                        top: (startMin / 60) * HOUR_H,
                        height: Math.max(18, ((endMin - startMin) / 60) * HOUR_H),
                        left: `calc(${leftPct}% + 2px)`,
                        width: `calc(${widthPct}% - 4px)`,
                        background: e.kind === "block"
                          ? `repeating-linear-gradient(45deg, ${c}22, ${c}22 6px, transparent 6px, transparent 12px)`
                          : `${c}22`,
                        borderColor: `${c}66`,
                        color: c,
                        cursor: draggable ? "grab" : "pointer",
                      }}
                      title={`${e.title} · ${fmtTimeRange(e)}`}
                    >
                      <div className="truncate font-semibold">
                        {e.recurrence ? "🔁 " : ""}{kindMeta[e.kind].icon} {e.title}
                        {continues && " →"}
                      </div>
                      <div className="truncate opacity-80">{minToHM(startMin)}</div>
                      {draggable && (
                        <div
                          onPointerDown={(ev) => beginResize(ev, e, dayIdx)}
                          className="absolute inset-x-0 bottom-0 h-2 cursor-ns-resize"
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
      <p className="mt-2 text-center text-[11px] text-white/30">
        Click a slot to add · drag empty space to block time · drag to move (hold Alt to copy) · drag the bottom edge to resize.
      </p>
    </div>
  );
}

// ---------------- Agenda ----------------
function AgendaView({
  calendar,
  pillars,
  onEventClick,
}: {
  calendar: CalendarEvent[];
  pillars: Pillar[];
  onEventClick: (e: CalendarEvent) => void;
}) {
  const groups = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    for (const e of calendar) {
      for (const k of rangeDays(dayKey(e.start), dayKey(e.end))) {
        if (!map.has(k)) map.set(k, []);
        map.get(k)!.push(e);
      }
    }
    for (const list of map.values())
      list.sort((a, b) => (a.allDay === b.allDay ? a.start.localeCompare(b.start) : a.allDay ? -1 : 1));
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [calendar]);

  if (groups.length === 0) {
    return (
      <div className="card text-center text-sm text-white/40">
        No events yet. Create one or schedule content to see it here.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {groups.map(([day, events]) => {
        const d = parseDT(`${day}T00:00:00`);
        return (
          <div key={day} className="card">
            <div className="mb-3 flex items-baseline gap-2">
              <span className="font-display text-lg font-bold text-white">{d.getDate()}</span>
              <span className="text-sm text-white/60">
                {d.toLocaleDateString("default", { weekday: "long", month: "long", year: "numeric" })}
              </span>
            </div>
            <div className="space-y-2">
              {events.map((e) => {
                const c = eventColor(e, pillars);
                return (
                  <button
                    key={e.id}
                    onClick={() => onEventClick(e)}
                    className="flex w-full items-center gap-3 rounded-xl border border-white/10 bg-white/[0.02] p-2.5 text-left transition hover:border-white/25"
                  >
                    <span className="h-9 w-1.5 shrink-0 rounded-full" style={{ background: c }} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold text-white">
                        {kindMeta[e.kind].icon} {e.title}
                      </div>
                      <div className="text-xs text-white/45">
                        {fmtTimeRange(e)} · {kindMeta[e.kind].label}
                        {e.location ? ` · ${e.location}` : ""}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ---------------- Event editor ----------------
function EventEditor({
  draft,
  setDraft,
  pillars,
  content,
  posts,
  productions,
  showProjectPicker,
  onClose,
  onSave,
  onDelete,
  onNavigate,
  onDetach,
  onDuplicate,
  conflicts,
}: {
  draft: Draft;
  setDraft: (d: Draft) => void;
  pillars: Pillar[];
  content: { id: string; title: string }[];
  posts: { id: string; title: string }[];
  productions: { id: string; title: string }[];
  showProjectPicker: boolean;
  onClose: () => void;
  onSave: () => void;
  onDelete?: () => void;
  onNavigate: (page: "content" | "posts") => void;
  onDetach?: () => void;
  onDuplicate?: () => void;
  conflicts: CalendarEvent[];
}) {
  const set = (patch: Partial<Draft>) => setDraft({ ...draft, ...patch });
  const locked = draft.source === "auto";

  // datetime-local <-> ISO
  const startInput = draft.allDay ? draft.start.slice(0, 10) : draft.start.slice(0, 16);
  const endInput = draft.allDay ? draft.end.slice(0, 10) : draft.end.slice(0, 16);
  const setStart = (v: string) => set({ start: draft.allDay ? `${v}T00:00:00` : `${v}:00` });
  const setEnd = (v: string) => set({ end: draft.allDay ? `${v}T00:00:00` : `${v}:00` });
  const toggleAllDay = (allDay: boolean) => {
    if (allDay) {
      set({ allDay, start: `${dayKey(draft.start)}T00:00:00`, end: `${dayKey(draft.end)}T00:00:00` });
    } else {
      set({ allDay, start: `${dayKey(draft.start)}T09:00:00`, end: `${dayKey(draft.end)}T10:00:00` });
    }
  };
  const setDuration = (mins: number) => {
    const s = parseDT(draft.start);
    const e = new Date(s.getTime() + mins * 60000);
    set({ end: localISO(e) });
  };
  const toggleReminder = (min: number) => {
    const has = draft.reminders.includes(min);
    set({ reminders: has ? draft.reminders.filter((m) => m !== min) : [...draft.reminders, min].sort((a, b) => a - b) });
  };
  const setRecurrence = (freq: "" | CalRecurrence["freq"]) => {
    if (!freq) set({ recurrence: undefined });
    else set({ recurrence: { ...(draft.recurrence || {}), freq, interval: draft.recurrence?.interval || 1 } });
  };
  const linkedContent = content.find((c) => c.id === draft.links.contentId);
  const linkedPost = posts.find((p) => p.id === draft.links.postId);

  return (
    <Drawer onClose={onClose}>
      <div className="mb-4 flex items-center justify-between">
        <div className="font-display text-lg font-bold text-white">
          {draft.id ? "Edit event" : "New event"}
        </div>
        <button className="text-white/40 hover:text-white" onClick={onClose} aria-label="Close">
          <X size={18} />
        </button>
      </div>

      {locked && (
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-amber-400/30 bg-amber-400/10 p-3 text-xs text-amber-200">
          <span>
            Auto-generated from a published post / scheduled content. Edits here are overwritten on the
            next sync. Detach it to edit freely.
          </span>
          {onDetach && (
            <button className="btn-ghost !py-1 !text-[11px] shrink-0" onClick={onDetach}>
              <Unlink size={12} /> Detach
            </button>
          )}
        </div>
      )}

      <div className="space-y-4">
        <div>
          <label className="label">Title</label>
          <input
            className="input"
            value={draft.title}
            onChange={(e) => set({ title: e.target.value })}
            placeholder="What's happening?"
            autoFocus
          />
        </div>

        <div>
          <label className="label">Type</label>
          <div className="flex flex-wrap gap-1.5">
            {KIND_ORDER.map((k) => {
              const km = kindMeta[k];
              const active = draft.kind === k;
              return (
                <button
                  key={k}
                  onClick={() => set({ kind: k })}
                  className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition"
                  style={
                    active
                      ? { borderColor: `${km.color}66`, background: `${km.color}22`, color: km.color }
                      : { borderColor: "rgba(255,255,255,0.08)", color: "rgba(255,255,255,0.6)" }
                  }
                >
                  {km.icon} {km.label}
                </button>
              );
            })}
          </div>
        </div>

        <label className="flex items-center gap-2 text-sm text-white/70">
          <input
            type="checkbox"
            checked={draft.allDay}
            onChange={(e) => toggleAllDay(e.target.checked)}
          />
          <Clock size={14} /> All day
        </label>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="label">Start</label>
            <input
              type={draft.allDay ? "date" : "datetime-local"}
              className="input"
              value={startInput}
              onChange={(e) => setStart(e.target.value)}
            />
          </div>
          <div>
            <label className="label">End</label>
            <input
              type={draft.allDay ? "date" : "datetime-local"}
              className="input"
              value={endInput}
              onChange={(e) => setEnd(e.target.value)}
            />
          </div>
        </div>

        {!draft.allDay && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-white/40">Duration:</span>
            {[15, 30, 60, 90, 120].map((m) => (
              <button
                key={m}
                onClick={() => setDuration(m)}
                className="rounded-lg border border-white/10 bg-white/[0.03] px-2 py-1 text-[11px] text-white/60 transition hover:text-white"
              >
                {m < 60 ? `${m}m` : `${m / 60}h`}
              </button>
            ))}
          </div>
        )}

        {conflicts.length > 0 && (
          <div className="rounded-xl border border-amber-400/30 bg-amber-400/10 p-2.5 text-xs text-amber-200">
            Overlaps {conflicts.length} other event{conflicts.length > 1 ? "s" : ""}:{" "}
            {conflicts.slice(0, 3).map((c) => c.title).join(", ")}
            {conflicts.length > 3 ? "…" : ""}
          </div>
        )}

        <div>
          <label className="label flex items-center gap-1.5">
            <MapPin size={13} /> Location
          </label>
          <input
            className="input"
            value={draft.location || ""}
            onChange={(e) => set({ location: e.target.value })}
            placeholder="Optional"
          />
        </div>

        {showProjectPicker && productions.length > 0 && (
          <div>
            <label className="label flex items-center gap-1.5">
              <Clapperboard size={13} /> Production
            </label>
            <select
              className="input"
              value={draft.productionId || ""}
              onChange={(e) => set({ productionId: e.target.value || undefined })}
            >
              <option value="">None</option>
              {productions.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Pillar</label>
            <select
              className="input"
              value={draft.pillarId || ""}
              onChange={(e) => set({ pillarId: e.target.value || undefined })}
            >
              <option value="">None</option>
              {pillars.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.icon} {p.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Color</label>
            <input
              type="color"
              className="h-9 w-full cursor-pointer rounded-lg border border-white/10 bg-transparent"
              value={draft.color || eventColorForInput(draft, pillars)}
              onChange={(e) => set({ color: e.target.value })}
            />
          </div>
        </div>

        {/* Recurrence */}
        <div>
          <label className="label flex items-center gap-1.5">
            <Repeat size={13} /> Repeat
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <select
              className="input w-auto"
              value={draft.recurrence?.freq || ""}
              onChange={(e) => setRecurrence(e.target.value as CalRecurrence["freq"] | "")}
            >
              <option value="">Does not repeat</option>
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
            </select>
            {draft.recurrence && (
              <>
                <span className="text-xs text-white/40">every</span>
                <input
                  type="number"
                  min={1}
                  className="input w-16"
                  value={draft.recurrence.interval || 1}
                  onChange={(e) =>
                    set({ recurrence: { ...draft.recurrence!, interval: Math.max(1, Number(e.target.value) || 1) } })
                  }
                />
                <span className="text-xs text-white/40">until</span>
                <input
                  type="date"
                  className="input w-auto"
                  value={draft.recurrence.until || ""}
                  onChange={(e) => set({ recurrence: { ...draft.recurrence!, until: e.target.value || undefined } })}
                />
              </>
            )}
          </div>
          {draft.recurrence && (
            <p className="mt-1 text-[11px] text-white/40">{recurrenceLabel(draft.recurrence)}</p>
          )}
        </div>

        {/* Reminders */}
        {!draft.allDay && (
          <div>
            <label className="label flex items-center gap-1.5">
              <Bell size={13} /> Reminders
            </label>
            <div className="flex flex-wrap gap-1.5">
              {REMINDER_PRESETS.map((r) => {
                const on = draft.reminders.includes(r.min);
                return (
                  <button
                    key={r.min}
                    onClick={() => toggleReminder(r.min)}
                    aria-pressed={on}
                    className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                      on
                        ? "border-cyan-400/50 bg-cyan-400/15 text-cyan-200"
                        : "border-white/10 bg-white/[0.03] text-white/55 hover:text-white"
                    }`}
                  >
                    {r.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div>
          <label className="label flex items-center gap-1.5">
            <Link2 size={13} /> Link to content
          </label>
          <div className="flex items-center gap-2">
            <select
              className="input flex-1"
              value={draft.links.contentId || ""}
              onChange={(e) => set({ links: { ...draft.links, contentId: e.target.value || undefined } })}
            >
              <option value="">None</option>
              {content.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
            {linkedContent && (
              <button className="btn-ghost !px-2.5" title="Open in Content" onClick={() => onNavigate("content")}>
                <ArrowUpRight size={16} />
              </button>
            )}
          </div>
        </div>

        <div>
          <label className="label flex items-center gap-1.5">
            <Link2 size={13} /> Link to published post
          </label>
          <div className="flex items-center gap-2">
            <select
              className="input flex-1"
              value={draft.links.postId || ""}
              onChange={(e) => set({ links: { ...draft.links, postId: e.target.value || undefined } })}
            >
              <option value="">None</option>
              {posts.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
            {linkedPost && (
              <button className="btn-ghost !px-2.5" title="Open in Posts" onClick={() => onNavigate("posts")}>
                <ArrowUpRight size={16} />
              </button>
            )}
          </div>
        </div>

        <div>
          <label className="label">Notes</label>
          <textarea
            className="input min-h-[80px]"
            value={draft.notes || ""}
            onChange={(e) => set({ notes: e.target.value })}
            placeholder="Details, agenda, reminders..."
          />
        </div>
      </div>

      <div className="mt-5 flex items-center justify-between gap-2 border-t border-white/10 pt-4">
        <div className="flex gap-2">
          {onDelete && (
            <button
              className="btn-ghost border-rose-500/30 text-rose-300 hover:bg-rose-500/10"
              onClick={onDelete}
            >
              <Trash2 size={15} /> Delete
            </button>
          )}
          {onDuplicate && (
            <button className="btn-ghost" title="Duplicate event" onClick={onDuplicate}>
              <Copy size={15} /> Duplicate
            </button>
          )}
        </div>
        <div className="flex gap-2">
          <button className="btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button className="btn-primary" onClick={onSave}>
            Save
          </button>
        </div>
      </div>
    </Drawer>
  );
}

function eventColorForInput(draft: Draft, pillars: Pillar[]) {
  return pillarById(pillars, draft.pillarId)?.color || kindMeta[draft.kind].color;
}

// ---------------- Drawer shell ----------------
function Drawer({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  useEffect(() => {
    const onEsc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onEsc);
    return () => document.removeEventListener("keydown", onEsc);
  }, [onClose]);

  return (
    <>
      <motion.div
        className="fixed inset-0 z-40 bg-black/50"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
      />
      <motion.div
        className="glass fixed inset-y-0 right-0 z-50 w-full overflow-y-auto p-5 sm:w-[440px]"
        initial={{ x: "100%" }}
        animate={{ x: 0 }}
        exit={{ x: "100%" }}
        transition={{ type: "spring", stiffness: 320, damping: 32 }}
      >
        {children}
      </motion.div>
    </>
  );
}
