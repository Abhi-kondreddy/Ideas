import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  ComposedChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Legend,
} from "recharts";
import {
  MapPin,
  Landmark,
  Coins,
  Languages,
  Clock,
  Users,
  CalendarCheck,
  ExternalLink,
  RefreshCw,
  Compass,
} from "lucide-react";
import { deriveNearbyFromSummary, fetchNearbySpots, flagEmoji } from "../services/geo";
import { fmt } from "../lib";
import type { DestinationSnapshot } from "../types";

export default function DestinationIntel({
  snapshot,
  onRefresh,
  refreshing,
}: {
  snapshot: DestinationSnapshot;
  onRefresh?: () => void;
  refreshing?: boolean;
}) {
  const loc = snapshot.location;
  const [nearbySpots, setNearbySpots] = useState<string[]>(snapshot.nearbySpots || []);
  const [nearbyLoading, setNearbyLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const loadNearby = async () => {
      // If snapshot already has nearby spots, use them directly.
      if (snapshot.nearbySpots && snapshot.nearbySpots.length > 0) {
        setNearbySpots(snapshot.nearbySpots);
        return;
      }
      setNearbyLoading(true);
      try {
        const spots = await fetchNearbySpots(loc.lat, loc.lon);
        if (!cancelled) {
          if (spots.length > 0) setNearbySpots(spots);
          else setNearbySpots(deriveNearbyFromSummary(snapshot.summary, loc.name));
        }
      } catch {
        if (!cancelled) setNearbySpots(deriveNearbyFromSummary(snapshot.summary, loc.name));
      } finally {
        if (!cancelled) setNearbyLoading(false);
      }
    };
    void loadNearby();
    return () => {
      cancelled = true;
    };
  }, [snapshot.fetchedAt, snapshot.nearbySpots, loc.lat, loc.lon]);

  const facts: { icon: JSX.Element; label: string; value?: string }[] = [
    { icon: <Landmark size={14} />, label: "Capital", value: snapshot.capital },
    { icon: <Coins size={14} />, label: "Currency", value: snapshot.currency },
    {
      icon: <Languages size={14} />,
      label: "Languages",
      value: snapshot.languages?.slice(0, 3).join(", "),
    },
    { icon: <Clock size={14} />, label: "Timezone", value: loc.timezone },
    {
      icon: <Users size={14} />,
      label: "Population",
      value: loc.population ? fmt(loc.population) : undefined,
    },
    {
      icon: <MapPin size={14} />,
      label: "Coordinates",
      value: `${loc.lat.toFixed(2)}, ${loc.lon.toFixed(2)}`,
    },
  ];

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="text-3xl">{flagEmoji(loc.countryCode)}</span>
          <div>
            <h3 className="font-display text-xl font-bold text-white">{loc.name}</h3>
            <p className="text-sm text-white/50">
              {[loc.admin1, loc.country].filter(Boolean).join(", ")}
              {snapshot.region ? ` · ${snapshot.region}` : ""}
            </p>
          </div>
        </div>
        {onRefresh && (
          <button
            className="btn-ghost !py-1.5 !text-xs"
            onClick={onRefresh}
            disabled={refreshing}
          >
            <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} /> Refresh
          </button>
        )}
      </div>

      {/* Facts grid */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {facts.map((f) => (
          <div key={f.label} className="rounded-xl border border-white/10 bg-white/[0.03] p-2.5">
            <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-white/40">
              {f.icon} {f.label}
            </div>
            <div className="mt-1 truncate text-sm font-medium text-white" title={f.value || ""}>
              {f.value || "—"}
            </div>
          </div>
        ))}
      </div>

      {/* Best time to visit */}
      {snapshot.bestMonths && snapshot.bestMonths.length > 0 && (
        <div className="rounded-xl border border-emerald-400/20 bg-emerald-400/[0.06] p-3">
          <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
            <CalendarCheck size={14} /> Best time to visit
          </div>
          <div className="flex flex-wrap gap-1.5">
            {snapshot.bestMonths.map((m) => (
              <span key={m} className="chip border-emerald-400/30 bg-emerald-400/10 text-emerald-200">
                {m}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Climate chart */}
      {snapshot.climate && snapshot.climate.length > 0 && (
        <motion.div
          className="rounded-xl border border-white/10 bg-white/[0.02] p-3"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
        >
          <div className="mb-3 text-xs font-semibold uppercase tracking-wider text-white/40">
            Climate (monthly normals)
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={snapshot.climate}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                <XAxis dataKey="month" stroke="#ffffff40" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis yAxisId="temp" stroke="#ffffff40" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => `${v}°`} />
                <YAxis yAxisId="rain" orientation="right" stroke="#ffffff40" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => `${v}mm`} />
                <Tooltip contentStyle={{ background: "#12121f", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 12 }} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar yAxisId="rain" dataKey="precip" name="Precip (mm)" fill="#22d3ee55" radius={[4, 4, 0, 0]} />
                <Line yAxisId="temp" type="monotone" dataKey="tMax" name="High °C" stroke="#f43f5e" strokeWidth={2.5} dot={false} />
                <Line yAxisId="temp" type="monotone" dataKey="tMin" name="Low °C" stroke="#a855f7" strokeWidth={2.5} dot={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </motion.div>
      )}

      {/* About / history */}
      {snapshot.summary && (
        <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
          <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-white/40">
            About & History
          </div>
          <div className="flex gap-4">
            {snapshot.thumb && (
              <img
                src={snapshot.thumb}
                alt={loc.name}
                className="h-24 w-24 shrink-0 rounded-xl object-cover"
              />
            )}
            <div className="min-w-0">
              <p className="text-sm leading-relaxed text-white/70">{snapshot.summary}</p>
              {snapshot.wikiUrl && (
                <a
                  href={snapshot.wikiUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-cyan-300 hover:underline"
                >
                  Read more on Wikipedia <ExternalLink size={12} />
                </a>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="rounded-xl border border-cyan-400/20 bg-cyan-400/[0.06] p-3">
        <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-cyan-200">
          <Compass size={14} /> Nearby spots you should not miss
        </div>
        {nearbyLoading ? (
          <div className="text-xs text-cyan-100/70">Loading nearby highlights...</div>
        ) : nearbySpots.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {nearbySpots.map((s) => (
              <span key={s} className="chip border-cyan-400/30 bg-cyan-400/10 text-cyan-100">
                {s}
              </span>
            ))}
          </div>
        ) : (
          <div className="text-xs text-cyan-100/75">
            Could not fetch nearby highlights right now. Use Refresh to try again.
          </div>
        )}
      </div>

      <div className="text-[11px] text-white/30">
        Data fetched {new Date(snapshot.fetchedAt).toLocaleString()} · Open-Meteo, Wikipedia, REST Countries
      </div>
    </div>
  );
}
