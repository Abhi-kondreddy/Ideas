import type {
  Pillar,
  PlatformDef,
  ContentItem,
  ProductionShot,
  Goal,
  Production,
  ShootDay,
  IdeaProject,
} from "./types";

// Shots and cast that a shoot day inherits from its selected scenes. Shots are
// linked to a scene via `shot.sceneId`; cast are linked via the `personId` on a
// scene's dialogue lines. These derived ids are "locked" in the schedule UI
// (they can't be removed without deselecting the scene) and are always included
// on the call sheet.
export function shootDayDerived(
  prod: Pick<Production, "shots" | "scenes">,
  sceneIds: string[]
): { shotIds: string[]; crewIds: string[] } {
  const set = new Set(sceneIds || []);
  const shotIds = prod.shots
    .filter((s) => s.sceneId && set.has(s.sceneId))
    .map((s) => s.id);
  const crew = new Set<string>();
  prod.scenes
    .filter((sc) => set.has(sc.id))
    .forEach((sc) =>
      (sc.dialogues || []).forEach((d) => {
        if (d.personId) crew.add(d.personId);
      })
    );
  return { shotIds, crewIds: [...crew] };
}

// The full (manual + scene-derived) shot and crew ids for a shoot day.
export function shootDayResolved(
  prod: Pick<Production, "shots" | "scenes">,
  day: ShootDay
): { shotIds: string[]; crewIds: string[] } {
  const derived = shootDayDerived(prod, day.sceneIds || []);
  return {
    shotIds: [...new Set([...(day.shotIds || []), ...derived.shotIds])],
    crewIds: [...new Set([...(day.crewIds || []), ...derived.crewIds])],
  };
}

export function fmt(n: number): string {
  if (Math.abs(n) >= 1_000_000) return (n / 1_000_000).toFixed(1) + "M";
  if (Math.abs(n) >= 1_000) return (n / 1_000).toFixed(1) + "K";
  return String(Math.round(n));
}

export function pct(n: number): string {
  return `${Math.round(n)}%`;
}

// Great-circle (as-the-crow-flies) distance in km between two lat/lon points.
export function haversineKm(
  a: { lat: number; lon: number },
  b: { lat: number; lon: number }
): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLon = ((b.lon - a.lon) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 + Math.sin(dLon / 2) ** 2 * Math.cos(lat1) * Math.cos(lat2);
  return 2 * R * Math.asin(Math.sqrt(h));
}

// Currency formatting with a compact fallback for very large amounts.
export function money(amount: number, currency = "USD"): string {
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency,
      maximumFractionDigits: Math.abs(amount) >= 1000 ? 0 : 2,
    }).format(amount || 0);
  } catch {
    return `${currency} ${Math.round(amount || 0)}`;
  }
}

export const CURRENCIES = ["USD", "EUR", "GBP", "INR", "AUD", "CAD", "AED", "SGD"];

// Convert an amount from one currency into the base currency using user-provided
// rates (units of base per 1 unit of the source currency). Missing rates fall
// back to 1:1 so nothing silently disappears.
export function convertMoney(
  amount: number,
  from: string,
  base: string,
  rates: Record<string, number>
): number {
  if (!from || from === base) return amount;
  const rate = rates[from];
  return typeof rate === "number" && rate > 0 ? amount * rate : amount;
}

export function pillarById(pillars: Pillar[], id?: string): Pillar | undefined {
  return pillars.find((p) => p.id === id);
}

export function engagementRate(kpis: {
  likes: number;
  comments: number;
  shares: number;
  saves: number;
  reach: number;
}): number {
  // Reach of 0 (or missing) is "unknown", not "infinite engagement".
  if (!kpis.reach || kpis.reach <= 0) return 0;
  return ((kpis.likes + kpis.comments + kpis.shares + kpis.saves) / kpis.reach) * 100;
}

export function platformById(platforms: PlatformDef[], id?: string): PlatformDef | undefined {
  return platforms.find((p) => p.id === id);
}

export function platformName(platforms: PlatformDef[], id?: string): string {
  return platformById(platforms, id)?.name || id || "";
}

export function platformIcon(platforms: PlatformDef[], id?: string): string {
  return platformById(platforms, id)?.icon || "";
}

export function formatName(
  platforms: PlatformDef[],
  platformId?: string,
  formatId?: string
): string {
  const p = platformById(platforms, platformId);
  const f = p?.formats.find((x) => x.id === formatId);
  return f?.name || formatId || "";
}

export function anyFormatName(platforms: PlatformDef[], formatId?: string): string {
  for (const p of platforms) {
    const f = p.formats.find((x) => x.id === formatId);
    if (f) return f.name;
  }
  return formatId || "";
}

export function firstFormatId(platforms: PlatformDef[], platformId?: string): string {
  return platformById(platforms, platformId)?.formats[0]?.id || "";
}

// Local-time "today" as YYYY-MM-DD (never UTC — avoids an off-by-one before
// the local day rolls over in positive-UTC timezones).
export const localTodayIso = (): string => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
};

// Proper ISO-8601 week key including the ISO week-year, so weeks that straddle
// a year boundary don't collide (e.g. 2025-W52 vs 2026-W01).
export const isoWeekKey = (iso: string): string => {
  const src = new Date(iso);
  const date = new Date(Date.UTC(src.getFullYear(), src.getMonth(), src.getDate()));
  const dayNum = (date.getUTCDay() + 6) % 7; // Mon = 0 ... Sun = 6
  date.setUTCDate(date.getUTCDate() - dayNum + 3); // nearest Thursday
  const firstThursday = new Date(Date.UTC(date.getUTCFullYear(), 0, 4));
  const firstDayNum = (firstThursday.getUTCDay() + 6) % 7;
  firstThursday.setUTCDate(firstThursday.getUTCDate() - firstDayNum + 3);
  const week =
    1 + Math.round((date.getTime() - firstThursday.getTime()) / (7 * 86400000));
  return `${date.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
};

// Shared goal pacing/ETA so Dashboard and Goals never disagree.
export interface GoalPacing {
  label: string; // human label: a date (YYYY-MM-DD), "Reached", "Need momentum", "Stalled"
  onTrack: boolean;
  etaDate?: string; // present only when a concrete date is predicted
  percent: number; // 0..100 progress
}

export function goalPacing(goal: Goal): GoalPacing {
  const range = Math.max(1, goal.target - goal.baseline);
  const percent = Math.min(100, Math.max(0, ((goal.current - goal.baseline) / range) * 100));
  const progress = goal.current - goal.baseline;
  const remaining = goal.target - goal.current;
  if (remaining <= 0) return { label: "Reached", onTrack: true, percent: 100 };
  if (progress <= 0) return { label: "Need momentum", onTrack: false, percent };
  const created = new Date(goal.createdAt).getTime();
  const elapsedDays = Math.max(1, (Date.now() - created) / 86400000);
  const perDay = progress / elapsedDays;
  if (perDay <= 0) return { label: "Stalled", onTrack: false, percent };
  const daysNeeded = Math.ceil(remaining / perDay);
  const eta = new Date(Date.now() + daysNeeded * 86400000);
  const etaDate = `${eta.getFullYear()}-${String(eta.getMonth() + 1).padStart(2, "0")}-${String(
    eta.getDate()
  ).padStart(2, "0")}`;
  // With a deadline, "on track" means the ETA lands on/before it. Without one,
  // steadily progressing counts as on track (a stalled goal already returned above).
  const onTrack = goal.deadline ? etaDate <= goal.deadline : true;
  return { label: etaDate, onTrack, etaDate, percent };
}

export const themeGradients: Record<string, string> = {
  aurora:
    "radial-gradient(circle at 15% -10%, rgba(168,85,247,0.20), transparent 42%), radial-gradient(circle at 85% 0%, rgba(34,211,238,0.16), transparent 38%), radial-gradient(circle at 50% 120%, rgba(244,63,94,0.14), transparent 45%)",
  midnight:
    "radial-gradient(circle at 20% 0%, rgba(59,130,246,0.18), transparent 40%), radial-gradient(circle at 80% 10%, rgba(99,102,241,0.16), transparent 38%)",
  sunset:
    "radial-gradient(circle at 20% 0%, rgba(251,146,60,0.20), transparent 42%), radial-gradient(circle at 80% 5%, rgba(244,63,94,0.18), transparent 38%), radial-gradient(circle at 50% 120%, rgba(168,85,247,0.14), transparent 45%)",
};

export function studioCompleteness(item: ContentItem): {
  score: number;
  done: number;
  total: number;
} {
  const checks = [
    !!item.hook?.trim(),
    !!item.targetDate,
    Object.values(item.phaseNotes || {}).some((v) => String(v || "").trim().length > 0),
    (item.shotPlan || []).length > 0,
    !!(item.scriptBlocks?.hook || item.scriptBlocks?.body || item.scriptBlocks?.cta),
    !!(
      (item.thumbnailLab?.styleNotes || "").trim() ||
      (item.thumbnailLab?.titleOptions || []).length > 0 ||
      (item.thumbnailLab?.textOptions || []).length > 0
    ),
    !!(
      (item.seoPack?.keywords || []).length > 0 ||
      Object.values(item.seoPack?.hashtagsByPlatform || {}).some((arr) => (arr || []).length > 0)
    ),
    Object.values(item.publishingChecklist || {}).some((map) =>
      Object.values(map || {}).some(Boolean)
    ),
    !!(
      (item.assetLinks?.rawFolder || "").trim() ||
      (item.assetLinks?.projectFile || "").trim() ||
      (item.assetLinks?.finalExport || "").trim() ||
      (item.assetLinks?.references || []).length > 0
    ),
    !!(
      (item.collabInfo?.brand || "").trim() ||
      (item.repurposePlan || []).length > 0
    ),
  ];

  const done = checks.filter(Boolean).length;
  const total = checks.length;
  return { score: Math.round((done / total) * 100), done, total };
}

// Compact production summary for a planned video (used in trip-level lists).
export function tripVideoSummary(item: ContentItem): {
  readiness: number;
  shotCount: number;
  doneShots: number;
  runtimeSec: number;
} {
  const shots = item.production?.shots || [];
  return {
    readiness: productionReadiness(item).score,
    shotCount: shots.length,
    doneShots: shots.filter((s) => s.done).length,
    runtimeSec: estimatedRuntimeSec(item),
  };
}

export interface TripShotRow {
  videoId: string;
  videoTitle: string;
  destination?: string;
  shot: ProductionShot;
}

export interface TripShotGroup {
  dayIndex?: number; // undefined = unassigned
  rows: TripShotRow[];
}

// Flatten every planned video's shot list into a schedule grouped by trip day.
// Videos/shots with no assigned day fall into a trailing "unassigned" group.
export function buildTripShotSchedule(videos: ContentItem[]): TripShotGroup[] {
  const byDay = new Map<number, TripShotRow[]>();
  const unassigned: TripShotRow[] = [];
  for (const v of videos) {
    const shots = v.production?.shots || [];
    if (shots.length === 0) continue;
    for (const shot of shots) {
      const row: TripShotRow = {
        videoId: v.id,
        videoTitle: v.title,
        destination: v.tripDestination,
        shot,
      };
      if (typeof v.tripDayIndex === "number" && v.tripDayIndex >= 1) {
        const bucket = byDay.get(v.tripDayIndex) || [];
        bucket.push(row);
        byDay.set(v.tripDayIndex, bucket);
      } else {
        unassigned.push(row);
      }
    }
  }
  const groups: TripShotGroup[] = Array.from(byDay.keys())
    .sort((a, b) => a - b)
    .map((dayIndex) => ({ dayIndex, rows: byDay.get(dayIndex) || [] }));
  if (unassigned.length > 0) groups.push({ dayIndex: undefined, rows: unassigned });
  return groups;
}

// Total planned runtime (seconds) summed from the production shot list.
export function estimatedRuntimeSec(item: ContentItem): number {
  return (item.production?.shots || []).reduce(
    (sum, s) => sum + (Number(s.durationSec) || 0),
    0
  );
}

// Format a seconds value as m:ss (e.g. 125 -> "2:05").
export function formatRuntime(totalSec: number): string {
  const sec = Math.max(0, Math.round(totalSec));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

// Production readiness is scored independently from studioCompleteness so the
// existing Studio meter (and its pinned test) stay unchanged.
// Idea Corner: how "solidified" a concept is (0-100). Counts filled sections
// plus the validation-checklist completion ratio, so ticking off validation
// items keeps nudging the score up even after the sections are drafted.
export function ideaReadiness(idea: IdeaProject): {
  score: number;
  filled: number;
  total: number;
} {
  const swotAny =
    idea.swot.strengths.length +
      idea.swot.weaknesses.length +
      idea.swot.opportunities.length +
      idea.swot.threats.length >
    0;
  const checks = [
    !!(idea.oneLiner && idea.oneLiner.trim()),
    !!(idea.problem && idea.problem.trim()),
    !!(idea.solution && idea.solution.trim()),
    !!(idea.targetMarket && idea.targetMarket.trim()),
    idea.personas.length > 0,
    idea.competitors.length > 0,
    swotAny,
    idea.advantages.length > 0,
    idea.risks.length > 0,
    idea.budgetLines.length > 0,
    idea.milestones.length > 0,
  ];
  const validationRatio =
    idea.validation.length > 0
      ? idea.validation.filter((v) => v.done).length / idea.validation.length
      : 0;
  const filled = checks.filter(Boolean).length;
  const total = checks.length + 1; // +1 weight for the validation checklist
  const score = Math.round(((filled + validationRatio) / total) * 100);
  return { score, filled, total };
}

export function productionReadiness(item: ContentItem): {
  score: number;
  done: number;
  total: number;
} {
  const p = item.production || {};
  const checks = [
    (p.shots || []).length > 0,
    (p.talkingPoints || []).length > 0,
    (p.actionItems || []).length > 0,
    (p.gear || []).length > 0,
    (p.locations || []).length > 0,
    (p.wardrobe || []).length > 0,
    !!p.callSheet?.date,
  ];
  const done = checks.filter(Boolean).length;
  const total = checks.length;
  return { score: Math.round((done / total) * 100), done, total };
}
