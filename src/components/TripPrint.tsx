import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { flagEmoji, timedFetch } from "../services/geo";
import { buildTripShotSchedule, tripVideoSummary, formatRuntime, haversineKm } from "../lib";
import type { Trip, ContentItem } from "../types";

const parseYmd = (s: string) => new Date(`${s}T00:00:00`);
const money = (n: number, cur = "USD") => {
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency: cur, maximumFractionDigits: 0 }).format(n);
  } catch {
    return `${cur} ${Math.round(n)}`;
  }
};
const longDate = (s?: string) =>
  s ? parseYmd(s).toLocaleDateString("default", { weekday: "short", month: "long", day: "numeric", year: "numeric" }) : "";
const dayLabel = (s: string) =>
  parseYmd(s).toLocaleDateString("default", { weekday: "long", month: "short", day: "numeric" });
const routePointAt = (pts: { lat: number; lon: number }[], t: number) => {
  if (pts.length === 0) return null;
  const idx = Math.max(0, Math.min(pts.length - 1, Math.round((pts.length - 1) * t)));
  return pts[idx];
};
const driveEta = (km: number) => {
  // Simple planning estimate (print-only) at ~60km/h average.
  const mins = Math.max(10, Math.round((km / 60) * 60));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h > 0 ? `${h}h ${String(m).padStart(2, "0")}m` : `${m}m`;
};

const ITIN_ICON: Record<string, string> = {
  activity: "🎟️",
  food: "🍽️",
  transport: "🚕",
  stay: "🏨",
  other: "📌",
};
const BOOKING_ICON: Record<string, string> = {
  flight: "✈️",
  train: "🚆",
  bus: "🚌",
  car: "🚗",
  hotel: "🏨",
  other: "🎫",
};

// --- palette ---------------------------------------------------------------
const INK = "#0f172a";
const BODY = "#334155";
const MUTED = "#64748b";
const LINE = "#e5e7eb";
const SOFT = "#f8fafc";

// A clean, light, print-optimized dossier for a single trip.
export default function TripPrint({ trip, content = [] }: { trip: Trip; content?: ContentItem[] }) {
  const accent = trip.color || "#7c3aed";
  const [roadLine, setRoadLine] = useState<{ lat: number; lon: number }[] | null>(null);
  const [roadLegs, setRoadLegs] = useState<{ km: number; mins: number }[] | null>(null);
  const [viaLabels, setViaLabels] = useState<{ name: string; lat: number; lon: number }[]>([]);

  // ---- derived numbers ----
  const spanDays =
    trip.startDate && trip.endDate
      ? Math.max(1, Math.round((parseYmd(trip.endDate).getTime() - parseYmd(trip.startDate).getTime()) / 86400000) + 1)
      : 0;
  const maxItinIdx = trip.itinerary.reduce((m, i) => Math.max(m, i.dayIndex || 0), 0);
  const baseDays = typeof trip.days === "number" ? trip.days : spanDays;
  const dayCount = Math.min(400, Math.max(baseDays, maxItinIdx));

  const dateForDay = (idx: number) =>
    trip.startDate
      ? new Date(parseYmd(trip.startDate).getTime() + (idx - 1) * 86400000).toISOString().slice(0, 10)
      : undefined;

  const bookingsTotal = trip.bookings.reduce((s, b) => s + (b.cost || 0), 0);
  const expenseTotal = trip.budget.expenses.reduce((s, e) => s + e.amount, 0);
  const spent = bookingsTotal + expenseTotal;
  const remaining = trip.budget.plannedTotal - spent;
  const itineraryCount = trip.itinerary.length;
  const packedCount = trip.packing.filter((p) => p.packed).length;
  const today = new Date().toISOString().slice(0, 10);
  const daysLeft =
    trip.startDate && trip.startDate > today
      ? Math.ceil((parseYmd(trip.startDate).getTime() - Date.now()) / 86400000)
      : trip.endDate && trip.endDate >= today
      ? Math.max(0, Math.ceil((parseYmd(trip.endDate).getTime() - Date.now()) / 86400000))
      : 0;
  const linkedVideos = content.filter((c) => c.tripId === trip.id);
  const pendingVideos = linkedVideos.filter((c) => c.status !== "posted").length;
  const shotSchedule = buildTripShotSchedule(linkedVideos);
  const totalShots = shotSchedule.reduce((s, g) => s + g.rows.length, 0);
  const totalShotRuntime = linkedVideos.reduce((s, c) => s + tripVideoSummary(c).runtimeSec, 0);
  const pendingBookings = trip.bookings.filter((b) => b.status !== "paid").length;
  const plannedBudget = trip.budget.lines.reduce((s, l) => s + (l.planned || 0), 0) || trip.budget.plannedTotal;

  const packingByCat = trip.packing.reduce<Record<string, typeof trip.packing>>((acc, p) => {
    (acc[p.category] ||= []).push(p);
    return acc;
  }, {});

  const hasItinerary = itineraryCount > 0;
  const hasBudget = trip.budget.plannedTotal > 0 || spent > 0;
  // Memoize on destinations so the routeLegs memo and the routing/geocode
  // effects don't re-run on every unrelated re-render.
  const routePoints = useMemo(
    () =>
      trip.destinations.map((d) => ({
        name: d.snapshot.location.name,
        countryCode: d.snapshot.location.countryCode,
        lat: d.snapshot.location.lat,
        lon: d.snapshot.location.lon,
      })),
    [trip.destinations]
  );
  const routeLegs = useMemo(
    () =>
      routePoints.length > 1
        ? routePoints.slice(0, -1).map((from, i) => {
            const to = routePoints[i + 1];
            const km = roadLegs?.[i]?.km ?? haversineKm(from, to);
            const mins = roadLegs?.[i]?.mins ?? Math.round((km / 60) * 60);
            return { from, to, km, mins };
          })
        : [],
    [routePoints, roadLegs]
  );
  const routeKm = routeLegs.reduce((s, l) => s + l.km, 0);

  useEffect(() => {
    let cancelled = false;
    const loadRoad = async () => {
      if (routePoints.length < 2) {
        setRoadLine(null);
        setRoadLegs(null);
        setViaLabels([]);
        return;
      }
      try {
        const coords = routePoints.map((p) => `${p.lon},${p.lat}`).join(";");
        const url = `https://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=geojson&steps=false`;
        const res = await timedFetch(url, 9000);
        if (!res.ok) throw new Error("route unavailable");
        const data = await res.json();
        const route = data?.routes?.[0];
        const geometry = route?.geometry?.coordinates;
        if (!route || !Array.isArray(geometry)) throw new Error("invalid route");
        const line = geometry
          .map((c: [number, number]) => ({ lat: c[1], lon: c[0] }))
          .filter((p: { lat: number; lon: number }) => Number.isFinite(p.lat) && Number.isFinite(p.lon));
        const legs = Array.isArray(route.legs)
          ? route.legs.map((l: any) => ({
              km: (l?.distance || 0) / 1000,
              mins: Math.max(1, Math.round((l?.duration || 0) / 60)),
            }))
          : null;
        if (!cancelled) {
          setRoadLine(line.length > 1 ? line : null);
          setRoadLegs(legs);
        }
      } catch {
        if (!cancelled) {
          setRoadLine(null);
          setRoadLegs(null);
        }
      }
    };
    void loadRoad();
    return () => {
      cancelled = true;
    };
  }, [trip.id, routePoints.map((p) => `${p.lat},${p.lon}`).join(";")]);

  useEffect(() => {
    let cancelled = false;
    const loadViaLabels = async () => {
      const source = roadLine && roadLine.length > 20 ? roadLine : routePoints;
      if (source.length < 3) {
        setViaLabels([]);
        return;
      }
      const samples = [0.25, 0.5, 0.75]
        .map((t) => routePointAt(source, t))
        .filter(Boolean) as { lat: number; lon: number }[];
      const names = await Promise.all(
        samples.map(async (p) => {
          try {
            const r = await timedFetch(
              `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${p.lat}&lon=${p.lon}`,
              7000
            );
            if (!r.ok) throw new Error("reverse failed");
            const j = await r.json();
            const a = j?.address || {};
            const name =
              a.city || a.town || a.village || a.municipality || a.county || j?.name || "Via";
            return { name: String(name), lat: p.lat, lon: p.lon };
          } catch {
            return { name: "Via", lat: p.lat, lon: p.lon };
          }
        })
      );
      const dedup = names.filter(
        (v, i) => names.findIndex((x) => x.name.toLowerCase() === v.name.toLowerCase()) === i
      );
      if (!cancelled) setViaLabels(dedup.slice(0, 3));
    };
    void loadViaLabels();
    return () => {
      cancelled = true;
    };
  }, [roadLine, routePoints.map((p) => `${p.lat},${p.lon}`).join(";")]);

  // ---- styles ----
  const styles: Record<string, CSSProperties> = {
    page: {
      fontFamily: "Inter, system-ui, -apple-system, sans-serif",
      color: BODY,
      background: "#ffffff",
      maxWidth: "820px",
      margin: "0 auto",
      padding: "0 4px 8px",
      lineHeight: 1.45,
    },
    sectionTitle: {
      display: "flex",
      alignItems: "center",
      gap: "8px",
      fontSize: "12px",
      textTransform: "uppercase",
      letterSpacing: "0.1em",
      color: INK,
      margin: "26px 0 12px",
      fontWeight: 800,
    },
    rule: { flex: 1, height: "2px", background: LINE, borderRadius: "2px" },
    countPill: {
      fontSize: "10px",
      fontWeight: 700,
      color: "#fff",
      background: accent,
      borderRadius: "999px",
      padding: "2px 8px",
      letterSpacing: "0.04em",
    },
    card: {
      border: `1px solid ${LINE}`,
      borderRadius: "12px",
      padding: "12px 14px",
      marginBottom: "10px",
      breakInside: "avoid",
    },
    muted: { color: MUTED, fontSize: "12px" },
  };

  const SectionTitle = ({ label, count }: { label: string; count?: number }) => (
    <div style={styles.sectionTitle}>
      <span style={{ width: "12px", height: "12px", borderRadius: "4px", background: accent }} />
      {label}
      {typeof count === "number" && count > 0 && <span style={styles.countPill}>{count}</span>}
      <span style={styles.rule} />
    </div>
  );

  return (
    <div id="trip-print-root">
      <div style={styles.page}>
        {/* ============ COVER ============ */}
        <div
          style={{
            position: "relative",
            borderRadius: "14px",
            padding: "16px 18px",
            background: `linear-gradient(135deg, ${accent} 0%, ${accent}cc 55%, ${accent}88 100%)`,
            color: "#fff",
            overflow: "hidden",
            marginTop: "4px",
          }}
        >
          <div
            style={{
              position: "absolute",
              right: "-26px",
              top: "-26px",
              width: "120px",
              height: "120px",
              borderRadius: "50%",
              background: "rgba(255,255,255,0.14)",
            }}
          />
          <div style={{ position: "relative" }}>
            <div style={{ fontSize: "11px", fontWeight: 600, letterSpacing: "0.12em", textTransform: "uppercase", opacity: 0.9 }}>
              Trip Dossier
            </div>
            <div style={{ fontSize: "24px", fontWeight: 800, marginTop: "6px", letterSpacing: "-0.01em" }}>
              {trip.emoji || "✈️"} {trip.title}
            </div>
            <div style={{ fontSize: "12px", opacity: 0.95, marginTop: "6px", fontWeight: 500 }}>
              {trip.startDate ? (
                <>
                  {longDate(trip.startDate)}
                  {trip.endDate ? ` – ${longDate(trip.endDate)}` : ""}
                </>
              ) : (
                <>{dayCount > 0 ? `${dayCount}-day plan · dates to be set` : "Dates to be set"}</>
              )}
            </div>

            <div style={{ marginTop: "10px", display: "flex", flexWrap: "wrap", gap: "6px" }}>
              <span
                style={{
                  background: "rgba(255,255,255,0.22)",
                  borderRadius: "999px",
                  padding: "3px 10px",
                  fontSize: "11px",
                  fontWeight: 700,
                  textTransform: "capitalize",
                }}
              >
                {trip.status}
              </span>
              {trip.destinations.map((d, i) => (
                <span
                  key={i}
                  style={{ background: "rgba(255,255,255,0.2)", borderRadius: "999px", padding: "3px 10px", fontSize: "11px" }}
                >
                  {flagEmoji(d.snapshot.location.countryCode)} {d.snapshot.location.name}
                </span>
              ))}
            </div>

            {trip.travelers.length > 0 && (
              <div style={{ marginTop: "8px", fontSize: "11px", opacity: 0.95 }}>
                <b>Travelers:</b> {trip.travelers.join(", ")}
              </div>
            )}
          </div>
        </div>

        {/* ============ QUICK STATS ============ */}
        <div style={{ display: "flex", gap: "10px", marginTop: "14px", breakInside: "avoid" }}>
          <KeyStat label="Duration" value={dayCount > 0 ? `${dayCount} day${dayCount === 1 ? "" : "s"}` : "—"} accent={accent} />
          <KeyStat label="Destinations" value={String(trip.destinations.length)} accent={accent} />
          <KeyStat label="Plans" value={String(itineraryCount)} accent={accent} />
          <KeyStat
            label={hasBudget ? "Budget" : "Bookings"}
            value={hasBudget ? money(trip.budget.plannedTotal || spent, trip.currency) : String(trip.bookings.length)}
            accent={accent}
          />
        </div>

        {/* ============ TRIP DASHBOARD STRIP ============ */}
        <SectionTitle label="Trip Dashboard" />
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr 1fr",
            gap: "10px",
            marginBottom: "10px",
            breakInside: "avoid",
          }}
        >
          <KeyStat label="Days Left" value={String(daysLeft)} accent={accent} />
          <KeyStat label="Planned Videos" value={`${linkedVideos.length} (${pendingVideos} pending)`} accent={accent} />
          <KeyStat label="Bookings" value={`${trip.bookings.length} (${pendingBookings} pending)`} accent={accent} />
          <KeyStat label="Budget Planned" value={plannedBudget > 0 ? money(plannedBudget, trip.currency) : "—"} accent={accent} />
          <KeyStat label="Budget Spent" value={spent > 0 ? money(spent, trip.currency) : "—"} accent={accent} />
          <KeyStat
            label="Budget Used"
            value={plannedBudget > 0 ? `${Math.max(0, Math.round((spent / plannedBudget) * 100))}%` : "—"}
            accent={accent}
          />
        </div>

        {trip.notes && (
          <div
            style={{
              marginTop: "14px",
              padding: "14px 16px",
              background: SOFT,
              borderRadius: "12px",
              borderLeft: `3px solid ${accent}`,
              fontSize: "13px",
              lineHeight: 1.6,
              color: "#374151",
              whiteSpace: "pre-wrap",
              breakInside: "avoid",
            }}
          >
            {trip.notes}
          </div>
        )}

        {/* ============ ROUTE MAP + DRIVE DETAILS ============ */}
        {routePoints.length > 0 && (
          <>
            <SectionTitle label="Route Overview" count={routePoints.length} />
            <div style={{ ...styles.card, padding: "10px 12px" }}>
              <RoutePreview points={routePoints} accent={accent} roadLine={roadLine} viaLabels={viaLabels} />
            </div>
            <div style={{ ...styles.card }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "8px" }}>
                <div style={{ fontWeight: 700, fontSize: "12px", color: INK }}>Drive details (estimated)</div>
                <div style={{ fontSize: "11px", color: MUTED }}>
                  Total approx: {Math.round(routeKm)} km · {driveEta(routeKm)}
                </div>
              </div>
              {routeLegs.length === 0 ? (
                <div style={{ ...styles.muted, fontStyle: "italic" }}>Add at least 2 destinations to compute route legs.</div>
              ) : (
                routeLegs.map((leg, i) => (
                  <div
                    key={`${leg.from.name}-${leg.to.name}-${i}`}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "10px",
                      padding: "6px 0",
                      borderTop: i === 0 ? "none" : `1px solid ${LINE}`,
                      fontSize: "12px",
                    }}
                  >
                    <span style={{ color: BODY }}>
                      {i + 1}. {flagEmoji(leg.from.countryCode)} {leg.from.name} → {flagEmoji(leg.to.countryCode)} {leg.to.name}
                    </span>
                    <span style={{ color: MUTED, fontWeight: 600 }}>
                      {Math.round(leg.km)} km · {driveEta(leg.km)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </>
        )}

        {/* ============ DESTINATIONS ============ */}
        {trip.destinations.length > 0 && (
          <>
            <SectionTitle label="Destinations" count={trip.destinations.length} />
            {trip.destinations.map((d, i) => {
              const loc = d.snapshot.location;
              const facts = [
                d.snapshot.capital && `Capital: ${d.snapshot.capital}`,
                d.snapshot.currency && `Currency: ${d.snapshot.currency}`,
                d.snapshot.languages?.length && `Languages: ${d.snapshot.languages.slice(0, 3).join(", ")}`,
                loc.timezone && `Timezone: ${loc.timezone}`,
              ].filter(Boolean) as string[];
              return (
                <div key={i} style={styles.card}>
                  <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <span style={{ fontSize: "26px" }}>{flagEmoji(loc.countryCode)}</span>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 700, fontSize: "15px", color: INK }}>{loc.name}</div>
                      <div style={styles.muted}>
                        {[loc.admin1, loc.country].filter(Boolean).join(", ")}
                        {d.snapshot.region ? ` · ${d.snapshot.region}` : ""}
                      </div>
                    </div>
                    {d.snapshot.bestMonths && d.snapshot.bestMonths.length > 0 && (
                      <div style={{ textAlign: "right" }}>
                        <div style={{ fontSize: "10px", textTransform: "uppercase", letterSpacing: "0.06em", color: MUTED }}>Best time</div>
                        <div style={{ fontWeight: 700, fontSize: "12px", color: accent }}>{d.snapshot.bestMonths.join(" · ")}</div>
                      </div>
                    )}
                  </div>
                  {facts.length > 0 && (
                    <div style={{ marginTop: "8px", display: "flex", flexWrap: "wrap", gap: "6px 14px", fontSize: "11px", color: BODY }}>
                      {facts.map((f) => (
                        <span key={f}>{f}</span>
                      ))}
                    </div>
                  )}
                  {d.snapshot.summary && (
                    <p style={{ marginTop: "8px", fontSize: "12px", lineHeight: 1.5, color: "#4b5563" }}>
                      {d.snapshot.summary.length > 320 ? `${d.snapshot.summary.slice(0, 320)}…` : d.snapshot.summary}
                    </p>
                  )}
                  {d.snapshot.nearbySpots && d.snapshot.nearbySpots.length > 0 && (
                    <div style={{ marginTop: "8px" }}>
                      <div style={{ fontSize: "10px", textTransform: "uppercase", letterSpacing: "0.06em", color: MUTED, marginBottom: "4px" }}>
                        Nearby must-see
                      </div>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                        {d.snapshot.nearbySpots.slice(0, 5).map((s) => (
                          <span
                            key={s}
                            style={{
                              border: "1px solid #cbd5e1",
                              borderRadius: 999,
                              padding: "2px 8px",
                              fontSize: "10px",
                              color: "#334155",
                              background: "#f8fafc",
                            }}
                          >
                            {s}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </>
        )}

        {/* ============ ITINERARY ============ */}
        {hasItinerary && (
          <>
            <SectionTitle label="Itinerary" count={dayCount} />
            {Array.from({ length: dayCount }, (_, k) => k + 1).map((day) => {
              const items = trip.itinerary
                .filter((i) => i.dayIndex === day)
                .sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || (a.time || "").localeCompare(b.time || ""));
              const dayDate = dateForDay(day);
              const dayCost = items.reduce((s, it) => s + (it.cost || 0), 0);
              return (
                <div key={day} style={styles.card}>
                  <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", marginBottom: items.length ? "8px" : "0" }}>
                    <div style={{ display: "flex", alignItems: "baseline", gap: "8px" }}>
                      <span
                        style={{
                          display: "inline-block",
                          minWidth: "22px",
                          textAlign: "center",
                          fontWeight: 800,
                          fontSize: "12px",
                          color: "#fff",
                          background: accent,
                          borderRadius: "6px",
                          padding: "2px 6px",
                        }}
                      >
                        {day}
                      </span>
                      <span style={{ fontWeight: 700, fontSize: "13px", color: INK }}>
                        {dayDate ? dayLabel(dayDate) : `Day ${day}`}
                      </span>
                    </div>
                    {dayCost > 0 && <span style={{ fontSize: "12px", fontWeight: 700, color: accent }}>{money(dayCost, trip.currency)}</span>}
                  </div>

                  {items.length === 0 ? (
                    <div style={{ ...styles.muted, fontStyle: "italic" }}>Open day — nothing planned yet.</div>
                  ) : (
                    items.map((it, idx) => (
                      <div
                        key={it.id}
                        style={{
                          display: "flex",
                          gap: "10px",
                          padding: "6px 0",
                          borderTop: idx === 0 ? "none" : `1px solid ${LINE}`,
                          fontSize: "13px",
                        }}
                      >
                        <span style={{ width: "44px", flexShrink: 0, color: MUTED, fontWeight: 600, fontSize: "12px" }}>
                          {it.time || "—"}
                        </span>
                        <span style={{ flexShrink: 0 }}>{ITIN_ICON[it.type] || "📌"}</span>
                        <span style={{ flex: 1 }}>
                          <span style={{ fontWeight: 600, color: INK }}>{it.title || "Untitled"}</span>
                          {it.location ? <span style={styles.muted}> · {it.location}</span> : null}
                          {it.notes ? <div style={{ ...styles.muted, marginTop: "2px" }}>{it.notes}</div> : null}
                        </span>
                        {it.cost ? <span style={{ ...styles.muted, fontWeight: 600 }}>{money(it.cost, trip.currency)}</span> : null}
                      </div>
                    ))
                  )}
                </div>
              );
            })}
          </>
        )}

        {/* ============ PLANNED VIDEOS ============ */}
        {linkedVideos.length > 0 && (
          <>
            <SectionTitle label="Planned Videos" count={linkedVideos.length} />
            {linkedVideos.map((v) => {
              const summary = tripVideoSummary(v);
              return (
                <div
                  key={v.id}
                  style={{ ...styles.card, display: "flex", gap: "10px", alignItems: "flex-start" }}
                >
                  <span style={{ fontSize: "18px", flexShrink: 0 }}>🎬</span>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 700, fontSize: "13px", color: INK }}>{v.title}</div>
                    <div style={styles.muted}>
                      {v.tripDestination ? `${v.tripDestination} · ` : ""}
                      {typeof v.tripDayIndex === "number" ? `Day ${v.tripDayIndex} · ` : ""}
                      {summary.readiness}% ready · {summary.doneShots}/{summary.shotCount} shots
                      {summary.runtimeSec > 0 ? ` · ${formatRuntime(summary.runtimeSec)}` : ""}
                    </div>
                  </div>
                </div>
              );
            })}
          </>
        )}

        {/* ============ SHOOT SCHEDULE ============ */}
        {totalShots > 0 && (
          <>
            <SectionTitle label="Shoot Schedule" count={totalShots} />
            <div style={{ ...styles.muted, marginTop: "-4px", marginBottom: "10px" }}>
              {linkedVideos.length} video{linkedVideos.length === 1 ? "" : "s"} · {totalShots} shot
              {totalShots === 1 ? "" : "s"}
              {totalShotRuntime > 0 ? ` · est. ${formatRuntime(totalShotRuntime)}` : ""}
            </div>
            {shotSchedule.map((g) => {
              const gDate = typeof g.dayIndex === "number" ? dateForDay(g.dayIndex) : undefined;
              const label =
                typeof g.dayIndex === "number"
                  ? gDate
                    ? dayLabel(gDate)
                    : `Day ${g.dayIndex}`
                  : "Unassigned day";
              return (
                <div key={g.dayIndex ?? "un"} style={styles.card}>
                  <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", marginBottom: "8px" }}>
                    <span style={{ fontWeight: 700, fontSize: "13px", color: INK }}>{label}</span>
                    <span style={{ fontSize: "12px", fontWeight: 700, color: accent }}>
                      {g.rows.length} shot{g.rows.length === 1 ? "" : "s"}
                    </span>
                  </div>
                  {g.rows.map((r, idx) => (
                    <div
                      key={`${r.videoId}-${r.shot.id}-${idx}`}
                      style={{
                        display: "flex",
                        gap: "10px",
                        padding: "6px 0",
                        borderTop: idx === 0 ? "none" : `1px solid ${LINE}`,
                        fontSize: "13px",
                      }}
                    >
                      <span style={{ flexShrink: 0, color: r.shot.done ? "#059669" : MUTED, fontWeight: 700 }}>
                        {r.shot.done ? "✓" : "○"}
                      </span>
                      <span style={{ flex: 1 }}>
                        <span style={{ fontWeight: 600, color: INK }}>{r.shot.shotType || "Shot"}</span>
                        {(r.shot.angle || r.shot.movement) && (
                          <span style={styles.muted}> · {[r.shot.angle, r.shot.movement].filter(Boolean).join(" / ")}</span>
                        )}
                        {(r.shot.location || r.destination) && (
                          <span style={styles.muted}> · 📍 {r.shot.location || r.destination}</span>
                        )}
                        <span style={{ ...styles.muted, display: "block", marginTop: "2px" }}>{r.videoTitle}</span>
                      </span>
                      {r.shot.durationSec ? (
                        <span style={{ ...styles.muted, fontWeight: 600 }}>{r.shot.durationSec}s</span>
                      ) : null}
                    </div>
                  ))}
                </div>
              );
            })}
          </>
        )}

        {/* ============ BOOKINGS ============ */}
        {trip.bookings.length > 0 && (
          <>
            <SectionTitle label="Bookings" count={trip.bookings.length} />
            {trip.bookings.map((b) => (
              <div key={b.id} style={{ ...styles.card, display: "flex", gap: "10px", alignItems: "flex-start" }}>
                <span style={{ fontSize: "20px", flexShrink: 0 }}>{BOOKING_ICON[b.kind] || "🎫"}</span>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 700, fontSize: "13px", color: INK }}>{b.title}</div>
                  <div style={styles.muted}>
                    <span style={{ textTransform: "capitalize" }}>{b.kind}</span>
                    {b.provider ? ` · ${b.provider}` : ""}
                    {b.ref ? ` · Ref ${b.ref}` : ""}
                  </div>
                  {(b.start || b.end) && (
                    <div style={{ ...styles.muted, marginTop: "2px" }}>
                      {b.start ? b.start.replace("T", " ") : ""}
                      {b.end ? ` → ${b.end.replace("T", " ")}` : ""}
                    </div>
                  )}
                  {b.url && <div style={{ ...styles.muted, marginTop: "2px", wordBreak: "break-all" }}>{b.url}</div>}
                  {b.notes && <div style={{ ...styles.muted, marginTop: "2px" }}>{b.notes}</div>}
                </div>
                <div style={{ textAlign: "right", flexShrink: 0 }}>
                  <div
                    style={{
                      fontSize: "10px",
                      fontWeight: 800,
                      textTransform: "uppercase",
                      letterSpacing: "0.05em",
                      color: b.status === "paid" ? "#16a34a" : b.status === "booked" ? accent : MUTED,
                    }}
                  >
                    {b.status}
                  </div>
                  {b.cost ? <div style={{ fontWeight: 700, fontSize: "13px", color: INK, marginTop: "2px" }}>{money(b.cost, b.currency || trip.currency)}</div> : null}
                </div>
              </div>
            ))}
          </>
        )}

        {/* ============ BUDGET ============ */}
        {hasBudget && (
          <>
            <SectionTitle label="Budget" />
            <div style={{ display: "flex", gap: "10px", marginBottom: "10px", breakInside: "avoid" }}>
              <KeyStat label="Planned" value={money(trip.budget.plannedTotal, trip.currency)} accent={accent} />
              <KeyStat label="Spent" value={money(spent, trip.currency)} accent={accent} />
              <KeyStat label="Remaining" value={money(remaining, trip.currency)} accent={remaining < 0 ? "#dc2626" : "#16a34a"} />
            </div>

            {trip.budget.lines.length > 0 && (
              <div style={styles.card}>
                <div style={{ fontWeight: 700, fontSize: "12px", color: INK, marginBottom: "8px" }}>Categories — planned vs actual</div>
                {trip.budget.lines.map((l, i) => {
                  const actual = trip.budget.expenses.filter((e) => e.category === l.category).reduce((s, e) => s + e.amount, 0);
                  const over = actual > l.planned && l.planned > 0;
                  const pct = l.planned ? Math.min(100, Math.round((actual / l.planned) * 100)) : actual > 0 ? 100 : 0;
                  return (
                    <div key={i} style={{ marginBottom: "8px" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", marginBottom: "3px" }}>
                        <span style={{ color: BODY, fontWeight: 600 }}>{l.category}</span>
                        <span style={{ color: over ? "#dc2626" : MUTED, fontWeight: 600 }}>
                          {money(actual, trip.currency)} / {money(l.planned, trip.currency)}
                        </span>
                      </div>
                      <div style={{ height: "6px", background: LINE, borderRadius: "999px", overflow: "hidden" }}>
                        <div style={{ height: "100%", width: `${pct}%`, background: over ? "#dc2626" : accent, borderRadius: "999px" }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {trip.budget.expenses.length > 0 && (
              <div style={styles.card}>
                <div style={{ fontWeight: 700, fontSize: "12px", color: INK, marginBottom: "6px" }}>Expenses</div>
                {trip.budget.expenses.map((e) => (
                  <div key={e.id} style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", padding: "3px 0", borderTop: `1px solid ${LINE}` }}>
                    <span style={{ color: BODY }}>{e.label}</span>
                    <span style={styles.muted}>{e.category}</span>
                    <span style={{ fontWeight: 600, color: INK }}>{money(e.amount, e.currency || trip.currency)}</span>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {/* ============ PACKING ============ */}
        {trip.packing.length > 0 && (
          <>
            <SectionTitle label={`Packing · ${packedCount}/${trip.packing.length} packed`} />
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
              {Object.entries(packingByCat).map(([cat, items]) => (
                <div key={cat} style={styles.card}>
                  <div style={{ fontWeight: 700, fontSize: "11px", textTransform: "uppercase", letterSpacing: "0.05em", color: accent, marginBottom: "5px" }}>
                    {cat}
                  </div>
                  {items.map((p) => (
                    <div key={p.id} style={{ fontSize: "12px", padding: "2px 0", color: p.packed ? MUTED : BODY }}>
                      <span style={{ color: p.packed ? "#16a34a" : MUTED }}>{p.packed ? "☑" : "☐"}</span>{" "}
                      <span style={{ textDecoration: p.packed ? "line-through" : "none" }}>
                        {p.label}
                        {p.qty > 1 ? ` ×${p.qty}` : ""}
                      </span>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </>
        )}

        {/* ============ DOCUMENTS ============ */}
        {trip.docs.length > 0 && (
          <>
            <SectionTitle label="Documents & checklist" count={trip.docs.length} />
            <div style={styles.card}>
              {trip.docs.map((d, i) => (
                <div key={d.id} style={{ fontSize: "13px", padding: "4px 0", borderTop: i === 0 ? "none" : `1px solid ${LINE}` }}>
                  <span style={{ color: d.done ? "#16a34a" : MUTED }}>{d.done ? "☑" : "☐"}</span>{" "}
                  <span style={{ color: d.done ? MUTED : BODY, textDecoration: d.done ? "line-through" : "none" }}>{d.label}</span>
                  {d.url ? <span style={{ ...styles.muted, wordBreak: "break-all" }}> · {d.url}</span> : null}
                </div>
              ))}
            </div>
          </>
        )}

        {/* ============ FOOTER ============ */}
        <div style={{ marginTop: "28px", paddingTop: "12px", borderTop: `1px solid ${LINE}`, textAlign: "center", ...styles.muted }}>
          <span style={{ fontWeight: 700, color: accent }}>Creator OS</span> · Trip Plan · Generated {new Date().toLocaleDateString("default", { month: "long", day: "numeric", year: "numeric" })}
        </div>
      </div>
    </div>
  );
}

function RoutePreview({
  points,
  accent,
  roadLine,
  viaLabels,
}: {
  points: { name: string; countryCode: string; lat: number; lon: number }[];
  accent: string;
  roadLine?: { lat: number; lon: number }[] | null;
  viaLabels?: { name: string; lat: number; lon: number }[];
}) {
  const W = 760;
  const H = 220;
  const pad = 22;
  const source = roadLine && roadLine.length > 1 ? roadLine : points;
  const lats = source.map((p) => p.lat);
  const lons = source.map((p) => p.lon);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLon = Math.min(...lons);
  const maxLon = Math.max(...lons);
  const latSpan = Math.max(0.01, maxLat - minLat);
  const lonSpan = Math.max(0.01, maxLon - minLon);
  const xy = (p: { lat: number; lon: number }) => {
    const x = pad + ((p.lon - minLon) / lonSpan) * (W - pad * 2);
    const y = H - pad - ((p.lat - minLat) / latSpan) * (H - pad * 2);
    return { x, y };
  };
  const nodes = points.map((p) => ({ ...p, ...xy(p) }));
  const lineNodes = source.map((p) => xy(p));
  const path = lineNodes.map((n, i) => `${i === 0 ? "M" : "L"} ${n.x} ${n.y}`).join(" ");
  const vias = (viaLabels || []).map((v) => ({ ...v, ...xy(v) }));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={220} style={{ display: "block", background: "#f8fafc", borderRadius: 10 }}>
      <defs>
        <linearGradient id="routeGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={accent} />
          <stop offset="100%" stopColor="#22d3ee" />
        </linearGradient>
      </defs>
      <rect x="0" y="0" width={W} height={H} fill="#f8fafc" />
      <path d={path} fill="none" stroke="#cbd5e1" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
      <path d={path} fill="none" stroke="url(#routeGrad)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      {nodes.map((n, i) => (
        <g key={`${n.name}-${i}`}>
          <circle cx={n.x} cy={n.y} r="11" fill="#fff" stroke={accent} strokeWidth="3" />
          <text x={n.x} y={n.y + 4} textAnchor="middle" fontSize="10" fontWeight="800" fill="#0f172a">
            {i + 1}
          </text>
          <text x={n.x + 14} y={n.y - 10} fontSize="10" fontWeight="700" fill="#334155">
            {flagEmoji(n.countryCode)} {n.name}
          </text>
        </g>
      ))}
      {vias.map((v, i) => (
        <g key={`${v.name}-${i}`}>
          <circle cx={v.x} cy={v.y} r="4.2" fill="#0f172a" opacity="0.7" />
          <text x={v.x + 8} y={v.y - 6} fontSize="9" fontWeight="700" fill="#475569">
            via {v.name}
          </text>
        </g>
      ))}
    </svg>
  );
}

function KeyStat({ label, value, accent }: { label: string; value: string; accent: string }) {
  return (
    <div
      style={{
        flex: 1,
        border: `1px solid ${LINE}`,
        borderRadius: "12px",
        padding: "10px 12px",
        background: SOFT,
        breakInside: "avoid",
      }}
    >
      <div style={{ fontSize: "10px", textTransform: "uppercase", letterSpacing: "0.07em", color: MUTED, fontWeight: 700 }}>{label}</div>
      <div style={{ fontSize: "17px", fontWeight: 800, color: accent, marginTop: "3px" }}>{value}</div>
    </div>
  );
}
