import { useEffect, useMemo, useState } from "react";
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { flagEmoji, timedFetch } from "../services/geo";
import { haversineKm } from "../lib";
import type { Trip } from "../types";

type Point = {
  lat: number;
  lon: number;
  name: string;
  country: string;
  countryCode: string;
  order: number;
};

const fmtKm = (km: number): string =>
  km >= 100 ? `${Math.round(km)} km` : `${km.toFixed(1)} km`;

// A pulsing dot marking the user's current position.
const myLocationIcon = () =>
  L.divIcon({
    className: "trip-map-me",
    html: `<div style="
      width:18px;height:18px;border-radius:9999px;
      background:#3b82f6;
      border:3px solid #ffffff;
      box-shadow:0 0 0 4px rgba(59,130,246,0.35), 0 2px 8px rgba(0,0,0,0.45);
    "></div>`,
    iconSize: [18, 18],
    iconAnchor: [9, 9],
    popupAnchor: [0, -12],
  });

// A small numbered pin so the route order is obvious on the map. Using a
// divIcon avoids Leaflet's default marker-image path issues under bundlers.
const numberedIcon = (n: number, color: string) =>
  L.divIcon({
    className: "trip-map-pin",
    html: `<div style="
      display:grid;place-items:center;
      width:28px;height:28px;border-radius:9999px;
      background:${color};color:#0b0b12;
      font-weight:700;font-size:13px;
      border:2px solid rgba(255,255,255,0.9);
      box-shadow:0 2px 8px rgba(0,0,0,0.45);
    ">${n}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -16],
  });

function FitBounds({ points, me }: { points: Point[]; me?: { lat: number; lon: number } | null }) {
  const map = useMap();
  const meKey = me ? `${me.lat},${me.lon}` : "";
  // Imperative map fitting is a side-effect — must run in useEffect, not useMemo.
  useEffect(() => {
    const coords: [number, number][] = points.map((p) => [p.lat, p.lon]);
    if (me) coords.push([me.lat, me.lon]);
    if (coords.length === 0) return;
    if (coords.length === 1) {
      map.setView(coords[0], 8);
      return;
    }
    map.fitBounds(L.latLngBounds(coords), { padding: [40, 40], maxZoom: 10 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [points, meKey, map]);
  return null;
}

export default function TripMap({ trip }: { trip: Trip }) {
  const [routeMode, setRouteMode] = useState<"direct" | "road">("road");
  const [roadLine, setRoadLine] = useState<[number, number][] | null>(null);
  const [roadMeta, setRoadMeta] = useState<{ km: number; mins: number } | null>(null);
  const [loadingRoad, setLoadingRoad] = useState(false);
  const [roadError, setRoadError] = useState<string | null>(null);
  const [myLoc, setMyLoc] = useState<{ lat: number; lon: number } | null>(null);
  const [locStatus, setLocStatus] = useState<"idle" | "loading" | "error">("idle");
  const [locError, setLocError] = useState<string | null>(null);
  const [roadFromMe, setRoadFromMe] = useState<Record<number, { km: number; mins: number }> | null>(null);
  const [loadingFromMe, setLoadingFromMe] = useState(false);
  const [fromMeError, setFromMeError] = useState<string | null>(null);

  const points: Point[] = useMemo(
    () =>
      trip.destinations
        .map((d, i) => ({
          lat: d.snapshot.location.lat,
          lon: d.snapshot.location.lon,
          name: d.snapshot.location.name,
          country: d.snapshot.location.country,
          countryCode: d.snapshot.location.countryCode,
          order: i + 1,
        }))
        .filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lon)),
    [trip.destinations]
  );

  useEffect(() => {
    let cancelled = false;
    // No routing API needed for 0-1 points.
    if (points.length < 2) {
      setRoadLine(null);
      setRoadMeta(null);
      setRoadError(null);
      setLoadingRoad(false);
      return;
    }
    // Fetch driving route from free public OSRM service.
    const loadRoadRoute = async () => {
      setLoadingRoad(true);
      setRoadError(null);
      try {
        const coords = points.map((p) => `${p.lon},${p.lat}`).join(";");
        const url = `https://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=geojson&steps=false`;
        const res = await timedFetch(url, 9000);
        if (!res.ok) throw new Error(`Routing failed (${res.status})`);
        const data = await res.json();
        const route = data?.routes?.[0];
        const geometry = route?.geometry?.coordinates;
        if (!route || !Array.isArray(geometry)) throw new Error("No route available");
        const line = geometry
          .map((c: [number, number]) => [c[1], c[0]] as [number, number])
          .filter((p: [number, number]) => Number.isFinite(p[0]) && Number.isFinite(p[1]));
        if (!cancelled) {
          setRoadLine(line.length > 1 ? line : null);
          setRoadMeta({
            km: (route.distance || 0) / 1000,
            mins: Math.round((route.duration || 0) / 60),
          });
        }
      } catch (e: any) {
        if (!cancelled) {
          setRoadLine(null);
          setRoadMeta(null);
          setRoadError(e?.message || "Could not load road route");
        }
      } finally {
        if (!cancelled) setLoadingRoad(false);
      }
    };
    void loadRoadRoute();
    return () => {
      cancelled = true;
    };
  }, [points]);

  // Real driving distance + time from the user's location to every stop, in a
  // single OSRM table request. Falls back to straight-line if it fails.
  useEffect(() => {
    let cancelled = false;
    if (!myLoc || points.length === 0) {
      setRoadFromMe(null);
      setFromMeError(null);
      setLoadingFromMe(false);
      return;
    }
    const loadTable = async () => {
      setLoadingFromMe(true);
      setFromMeError(null);
      try {
        const coords =
          `${myLoc.lon},${myLoc.lat};` + points.map((p) => `${p.lon},${p.lat}`).join(";");
        const url = `https://router.project-osrm.org/table/v1/driving/${coords}?sources=0&annotations=distance,duration`;
        const res = await timedFetch(url, 9000);
        if (!res.ok) throw new Error(`Distance lookup failed (${res.status})`);
        const data = await res.json();
        const dist: (number | null)[] | undefined = data?.distances?.[0];
        const dur: (number | null)[] | undefined = data?.durations?.[0];
        if (!Array.isArray(dist)) throw new Error("No distances returned");
        const map: Record<number, { km: number; mins: number }> = {};
        points.forEach((p, i) => {
          const meters = dist[i + 1];
          const secs = dur?.[i + 1];
          if (typeof meters === "number" && Number.isFinite(meters)) {
            map[p.order] = {
              km: meters / 1000,
              mins: typeof secs === "number" ? Math.round(secs / 60) : 0,
            };
          }
        });
        if (!cancelled) setRoadFromMe(Object.keys(map).length ? map : null);
      } catch (e: any) {
        if (!cancelled) {
          setRoadFromMe(null);
          setFromMeError(e?.message || "Could not load road distances");
        }
      } finally {
        if (!cancelled) setLoadingFromMe(false);
      }
    };
    void loadTable();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myLoc?.lat, myLoc?.lon, points]);

  const requestMyLocation = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setLocStatus("error");
      setLocError("Geolocation isn't available in this browser.");
      return;
    }
    setLocStatus("loading");
    setLocError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setMyLoc({ lat: pos.coords.latitude, lon: pos.coords.longitude });
        setLocStatus("idle");
      },
      (err) => {
        setLocStatus("error");
        setLocError(
          err.code === err.PERMISSION_DENIED
            ? "Location permission denied — enable it to see distances from you."
            : "Couldn't get your location. Please try again."
        );
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }
    );
  };

  if (points.length === 0) {
    return (
      <div className="card text-center text-sm text-white/40">
        Add destinations in the Overview tab to see them plotted on the map with a route.
      </div>
    );
  }

  const routeColor = trip.color || "#22d3ee";
  const directLine = points.map((p) => [p.lat, p.lon] as [number, number]);
  const line =
    routeMode === "road" && roadLine && roadLine.length > 1 ? roadLine : directLine;
  const center: [number, number] = [points[0].lat, points[0].lon];
  const roadUnavailable =
    routeMode === "road" && points.length > 1 && !loadingRoad && (!roadLine || !!roadError);

  // Straight-line distances from the user's current location to each stop.
  const kmByOrder: Record<number, number> = {};
  if (myLoc) for (const p of points) kmByOrder[p.order] = haversineKm(myLoc, p);
  const nearest =
    myLoc && points.length > 0
      ? points
          .map((p) => ({ point: p, km: kmByOrder[p.order] }))
          .reduce((a, b) => (b.km < a.km ? b : a))
      : null;

  // Per-stop distance label: prefer real road distance/time, fall back to direct.
  const distLabel = (order: number): string => {
    const road = roadFromMe?.[order];
    if (road) return `${fmtKm(road.km)} · ~${road.mins} min by road`;
    if (myLoc) return `${fmtKm(kmByOrder[order])} direct`;
    return "";
  };
  // Nearest stop by road (when routing is available for at least one stop).
  const nearestByRoad =
    myLoc && roadFromMe
      ? points
          .filter((p) => roadFromMe[p.order])
          .map((p) => ({ point: p, km: roadFromMe[p.order].km, mins: roadFromMe[p.order].mins }))
          .reduce<{ point: Point; km: number; mins: number } | null>(
            (a, b) => (a === null || b.km < a.km ? b : a),
            null
          )
      : null;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
              routeMode === "direct"
                ? "border-cyan-400/50 bg-cyan-400/15 text-cyan-100"
                : "border-white/10 bg-white/[0.03] text-white/60 hover:text-white"
            }`}
            onClick={() => setRouteMode("direct")}
          >
            Direct line
          </button>
          <button
            className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
              routeMode === "road"
                ? "border-cyan-400/50 bg-cyan-400/15 text-cyan-100"
                : "border-white/10 bg-white/[0.03] text-white/60 hover:text-white"
            }`}
            onClick={() => setRouteMode("road")}
          >
            Road route
          </button>
          <button
            className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
              myLoc
                ? "border-blue-400/50 bg-blue-400/15 text-blue-100"
                : "border-white/10 bg-white/[0.03] text-white/60 hover:text-white"
            }`}
            onClick={requestMyLocation}
            disabled={locStatus === "loading"}
          >
            {locStatus === "loading"
              ? "Locating…"
              : myLoc
              ? "Update my location"
              : "📍 Use my location"}
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {nearestByRoad ? (
            <span className="chip border-blue-400/30 bg-blue-400/10 text-blue-100">
              Nearest by road: {flagEmoji(nearestByRoad.point.countryCode)} {nearestByRoad.point.name}{" "}
              · {fmtKm(nearestByRoad.km)} · ~{nearestByRoad.mins} min
            </span>
          ) : (
            nearest && (
              <span className="chip border-blue-400/30 bg-blue-400/10 text-blue-100">
                Nearest: {flagEmoji(nearest.point.countryCode)} {nearest.point.name} ·{" "}
                {fmtKm(nearest.km)} from you
              </span>
            )
          )}
          {routeMode === "road" && roadMeta && (
            <span className="chip border-cyan-400/30 bg-cyan-400/10 text-cyan-100">
              {roadMeta.km.toFixed(1)} km · ~{roadMeta.mins} min
            </span>
          )}
        </div>
      </div>

      {locError && <div className="text-xs text-amber-300/90">{locError}</div>}
      {myLoc && loadingFromMe && (
        <div className="text-xs text-white/45">Calculating road distances from you…</div>
      )}
      {myLoc && !loadingFromMe && fromMeError && (
        <div className="text-xs text-amber-300/90">
          Road distances unavailable right now — showing straight-line distance from you.
        </div>
      )}

      {loadingRoad && routeMode === "road" && (
        <div className="text-xs text-white/45">Loading road route...</div>
      )}
      {roadUnavailable && (
        <div className="text-xs text-amber-300/90">
          Road route unavailable for this path right now. Showing direct line instead.
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-white/10">
        <MapContainer
          center={center}
          zoom={5}
          scrollWheelZoom
          style={{ height: 460, width: "100%", background: "#eef2ff" }}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
          />
          {line.length > 1 && (
            <>
              {/* Soft underlay to make the route pop on light tiles. */}
              <Polyline
                positions={line}
                pathOptions={{
                  color: "#0f172a",
                  weight: 8,
                  opacity: 0.22,
                  lineCap: "round",
                  lineJoin: "round",
                }}
              />
              {/* Main route line: solid, smooth, and clear. */}
              <Polyline
                positions={line}
                pathOptions={{
                  color: routeColor,
                  weight: 4.5,
                  opacity: 0.95,
                  lineCap: "round",
                  lineJoin: "round",
                }}
              />
            </>
          )}
          {/* Dashed connector from the user's location to the first stop. */}
          {myLoc && (
            <Polyline
              positions={[[myLoc.lat, myLoc.lon], [points[0].lat, points[0].lon]]}
              pathOptions={{
                color: "#3b82f6",
                weight: 2.5,
                opacity: 0.8,
                dashArray: "2 8",
                lineCap: "round",
              }}
            />
          )}
          {points.map((p) => (
            <Marker key={p.order} position={[p.lat, p.lon]} icon={numberedIcon(p.order, routeColor)}>
              <Popup>
                <div style={{ fontWeight: 600 }}>
                  {flagEmoji(p.countryCode)} {p.name}
                </div>
                <div style={{ opacity: 0.7 }}>{p.country}</div>
                {myLoc && (
                  <div style={{ marginTop: 4, color: "#2563eb", fontWeight: 600 }}>
                    {distLabel(p.order)} from you
                  </div>
                )}
              </Popup>
            </Marker>
          ))}
          {myLoc && (
            <Marker position={[myLoc.lat, myLoc.lon]} icon={myLocationIcon()}>
              <Popup>
                <div style={{ fontWeight: 600 }}>You are here</div>
              </Popup>
            </Marker>
          )}
          <FitBounds points={points} me={myLoc} />
        </MapContainer>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {points.map((p, i) => (
          <div key={p.order} className="flex items-center gap-2">
            <span className="flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.03] py-1 pl-1.5 pr-3 text-sm text-white/70">
              <span
                className="grid h-6 w-6 place-items-center rounded-full text-xs font-bold text-ink-950"
                style={{ background: routeColor }}
              >
                {p.order}
              </span>
              {flagEmoji(p.countryCode)} {p.name}
              {myLoc && (
                <span className="ml-1 text-xs text-blue-200/80">· {distLabel(p.order)} from you</span>
              )}
            </span>
            {i < points.length - 1 && <span className="text-white/25">→</span>}
          </div>
        ))}
      </div>
    </div>
  );
}
