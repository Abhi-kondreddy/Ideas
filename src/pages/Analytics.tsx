import { useState } from "react";
import { motion } from "framer-motion";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Crown, Zap, Users, Eye, Clock, ChevronDown, Youtube, Instagram } from "lucide-react";
import { useStore } from "../store/useStore";
import { useIntegrations } from "../store/useIntegrations";
import { aggregate, scopeOptions, normalizeScope, type Insights } from "../insights";
import { engagementRate, fmt, isoWeekKey, pillarById, anyFormatName } from "../lib";

const watchTime = (mins: number): string =>
  mins >= 60 ? `${fmt(Math.round(mins / 60))} h` : `${fmt(mins)} min`;

export default function Analytics() {
  const integrations = useStore((s) => s.integrations);
  const scopeRaw = useIntegrations((s) => s.scope);
  const setScope = useIntegrations((s) => s.setScope);

  const scope = normalizeScope(integrations, scopeRaw);
  const options = scopeOptions(integrations);
  const insights = aggregate(integrations, scope);
  const live = insights.connectedCount > 0;
  const range = integrations.rangeDays;

  const [manualOpen, setManualOpen] = useState(!live);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">Analytics</h1>
          <p className="mt-1 text-white/50">
            {live
              ? "Live performance from your connected accounts."
              : "Understand what grows each pillar and platform."}
          </p>
        </div>
        {live && (
          <select
            className="input w-auto"
            value={scope}
            onChange={(e) => setScope(e.target.value)}
            aria-label="Filter by account"
          >
            {options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.icon} {o.label}
              </option>
            ))}
          </select>
        )}
      </div>

      {live ? (
        <IntegrationAnalytics insights={insights} range={range} />
      ) : (
        <div className="card text-sm text-white/50">
          No accounts connected yet — showing your manually logged posts below. Head to{" "}
          <b className="text-white/70">Integrations</b> to connect YouTube and Instagram for live analytics.
        </div>
      )}

      {/* Manual posts analytics (secondary) */}
      <div>
        <button
          className="flex w-full items-center justify-between rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3 text-left transition hover:border-white/20"
          onClick={() => setManualOpen((o) => !o)}
        >
          <span className="font-display text-base font-semibold text-white">
            Manual posts analytics
          </span>
          <ChevronDown size={18} className={`text-white/40 transition ${manualOpen ? "rotate-180" : ""}`} />
        </button>
        {manualOpen && (
          <div className="mt-4">
            <ManualAnalytics />
          </div>
        )}
      </div>
    </div>
  );
}

// ---------------- Connected-account analytics ----------------
function IntegrationAnalytics({ insights, range }: { insights: Insights; range: number }) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Total Audience" value={fmt(insights.audience)} />
        <Stat label={`Views (${range}d)`} value={fmt(insights.rangeViews)} />
        <Stat label={`Reach (${range}d)`} value={fmt(insights.rangeReach)} />
        <Stat label={`Watch time (${range}d)`} value={watchTime(insights.minutesWatched)} />
      </div>

      {insights.dailySeries.length > 1 && (
        <motion.div className="card" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}>
          <h3 className="mb-4 font-display text-lg font-semibold text-white">Daily reach &amp; views</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={insights.dailySeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                <XAxis dataKey="label" stroke="#ffffff40" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="#ffffff40" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => fmt(Number(v))} />
                <Tooltip contentStyle={{ background: "#12121f", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 12 }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Line type="monotone" dataKey="views" name="YouTube views" stroke="#ff3b30" strokeWidth={2.5} dot={false} />
                <Line type="monotone" dataKey="reach" name="Instagram reach" stroke="#e1306c" strokeWidth={2.5} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </motion.div>
      )}

      {insights.accounts.length > 1 && (
        <motion.div className="card" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}>
          <h3 className="mb-4 font-display text-lg font-semibold text-white">Account comparison</h3>
          <div className="space-y-2">
            {insights.accounts.map((a, i) => {
              const max = insights.accounts[0]?.audience || 1;
              const ratio = Math.max(4, (a.audience / max) * 100);
              return (
                <div key={a.key} className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                  <div className="mb-2 flex items-center justify-between text-sm">
                    <span className="flex items-center gap-2 font-medium text-white">
                      <span className="font-display text-white/30">#{i + 1}</span>
                      {a.kind === "youtube" ? (
                        <Youtube size={14} className="text-[#ff3b30]" />
                      ) : (
                        <Instagram size={14} className="text-[#e1306c]" />
                      )}
                      {a.name}
                    </span>
                    <span className="flex items-center gap-3 text-white/60">
                      <span className="inline-flex items-center gap-1">
                        <Users size={13} /> {fmt(a.audience)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Eye size={13} /> {fmt(a.rangeMetric)}
                      </span>
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-white/10">
                    <motion.div
                      className="h-full rounded-full"
                      style={{ background: a.color }}
                      initial={{ width: 0 }}
                      animate={{ width: `${ratio}%` }}
                      transition={{ duration: 0.7 }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </motion.div>
      )}

      <motion.div className="card" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}>
        <h3 className="mb-4 font-display text-lg font-semibold text-white">Top content ({range}d)</h3>
        <div className="space-y-2">
          {insights.topContent.slice(0, 8).map((t, i) => (
            <a
              key={t.id}
              href={t.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5 transition hover:border-white/25"
            >
              <span className="font-display text-lg font-bold text-white/30">#{i + 1}</span>
              {t.thumb ? (
                <img src={t.thumb} alt="" className="h-9 w-14 rounded object-cover" />
              ) : (
                <span
                  className="grid h-9 w-9 shrink-0 place-items-center rounded"
                  style={{ background: t.platform === "youtube" ? "#ff3b3022" : "#e1306c22" }}
                >
                  {t.platform === "youtube" ? (
                    <Youtube size={16} className="text-[#ff3b30]" />
                  ) : (
                    <Instagram size={16} className="text-[#e1306c]" />
                  )}
                </span>
              )}
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium text-white">{t.title}</div>
                <div className="text-xs text-white/40">{t.sub}</div>
              </div>
              <span className="shrink-0 text-sm font-semibold text-white/70">
                {fmt(t.metric)} {t.metricLabel}
              </span>
            </a>
          ))}
          {insights.topContent.length === 0 && (
            <div className="text-sm text-white/40">Sync your accounts to see top content.</div>
          )}
        </div>
      </motion.div>

      <div className="flex items-center gap-2 text-xs text-white/35">
        <Clock size={12} /> Range ({range}d) and data freshness are controlled on the Integrations page.
      </div>
    </div>
  );
}

// ---------------- Manual posts analytics (secondary) ----------------
function ManualAnalytics() {
  const { posts, pillars, platforms, content } = useStore();
  const experiments = content.filter((c) => c.experiment?.hypothesis?.trim());
  const expWins = experiments.filter((c) => c.experiment?.result === "win").length;
  const expLosses = experiments.filter((c) => c.experiment?.result === "lose").length;

  const perPillar = pillars.map((p) => {
    const items = posts.filter((x) => x.pillarId === p.id);
    const views = items.reduce((s, x) => s + x.kpis.views, 0);
    const reach = items.reduce((s, x) => s + x.kpis.reach, 0);
    const er =
      items.length > 0
        ? items.reduce((s, x) => s + engagementRate(x.kpis), 0) / items.length
        : 0;
    return {
      id: p.id,
      name: p.name,
      color: p.color,
      posts: items.length,
      views,
      reach,
      er: Number(er.toFixed(1)),
    };
  });

  const formatPerf = (() => {
    const map: Record<string, number> = {};
    posts.forEach((p) => {
      const name = anyFormatName(platforms, p.format);
      map[name] = (map[name] || 0) + p.kpis.views;
    });
    return Object.entries(map).map(([format, views]) => ({ format, views }));
  })();

  const platformPerf = platforms
    .map((pf) => {
      const items = posts.filter((x) => x.platform === pf.id);
      return {
        id: pf.id,
        name: pf.name,
        icon: pf.icon,
        color: pf.color,
        posts: items.length,
        views: items.reduce((s, x) => s + x.kpis.views, 0),
      };
    })
    .filter((x) => x.posts > 0);

  const topPosts = [...posts].sort((a, b) => b.kpis.views - a.kpis.views).slice(0, 5);

  const weeklyTrend = (() => {
    const map: Record<string, { views: number; erSum: number; count: number }> = {};
    posts.forEach((p) => {
      const wk = isoWeekKey(p.publishedAt);
      map[wk] = map[wk] || { views: 0, erSum: 0, count: 0 };
      map[wk].views += p.kpis.views;
      map[wk].erSum += engagementRate(p.kpis);
      map[wk].count += 1;
    });
    return Object.entries(map)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([week, v]) => ({
        week: week.replace(/^\d+-/, ""),
        views: v.views,
        er: Number((v.erSum / Math.max(1, v.count)).toFixed(1)),
      }));
  })();

  const comparison = [...perPillar]
    .map((p) => ({ ...p, viewsPerPost: p.posts > 0 ? Math.round(p.views / p.posts) : 0 }))
    .sort((a, b) => b.viewsPerPost - a.viewsPerPost);
  const champion = comparison[0];

  // "What's working for you" — plain-language takeaways from your own posts.
  const insights: string[] = (() => {
    if (posts.length < 3) return [];
    const WD = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    const out: string[] = [];

    const pillarAvg = perPillar
      .filter((p) => p.posts > 0)
      .map((p) => ({ name: p.name, avg: p.views / p.posts }));
    if (pillarAvg.length) {
      const best = pillarAvg.reduce((a, b) => (b.avg > a.avg ? b : a));
      out.push(`${best.name} is your top pillar — ${fmt(Math.round(best.avg))} avg views/post.`);
    }

    const fmtMap: Record<string, { v: number; n: number }> = {};
    posts.forEach((p) => {
      const name = anyFormatName(platforms, p.format);
      fmtMap[name] = fmtMap[name] || { v: 0, n: 0 };
      fmtMap[name].v += p.kpis.views;
      fmtMap[name].n += 1;
    });
    const fmtAvg = Object.entries(fmtMap).map(([name, x]) => ({ name, avg: x.v / x.n }));
    if (fmtAvg.length) {
      const best = fmtAvg.reduce((a, b) => (b.avg > a.avg ? b : a));
      out.push(`${best.name} performs best — ${fmt(Math.round(best.avg))} avg views.`);
    }

    const dayMap: Record<number, { v: number; n: number }> = {};
    posts.forEach((p) => {
      const d = new Date(`${p.publishedAt}T00:00:00`).getDay();
      dayMap[d] = dayMap[d] || { v: 0, n: 0 };
      dayMap[d].v += p.kpis.views;
      dayMap[d].n += 1;
    });
    const dayAvg = Object.entries(dayMap).map(([d, x]) => ({ d: Number(d), avg: x.v / x.n }));
    if (dayAvg.length > 1) {
      const best = dayAvg.reduce((a, b) => (b.avg > a.avg ? b : a));
      out.push(`Posts published on ${WD[best.d]} tend to do best.`);
    }

    const ers = posts.map((p) => engagementRate(p.kpis)).filter((x) => x > 0);
    if (ers.length) {
      const avg = ers.reduce((a, b) => a + b, 0) / ers.length;
      out.push(`Your average engagement rate is ${avg.toFixed(1)}%.`);
    }
    return out;
  })();

  return (
    <div className="space-y-6">
      {insights.length > 0 && (
        <div className="card border-cyan-400/20 bg-cyan-400/[0.03]">
          <h3 className="mb-3 font-display text-base font-semibold text-white">
            What's working for you
          </h3>
          <ul className="space-y-1.5 text-sm text-white/75">
            {insights.map((t, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="mt-0.5 text-cyan-300">▹</span>
                <span>{t}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {experiments.length > 0 && (
        <div className="card">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-display text-base font-semibold text-white">Experiments</h3>
            <div className="flex items-center gap-2 text-xs">
              <span className="chip border-emerald-400/40 bg-emerald-400/10 text-emerald-300">
                {expWins} win{expWins === 1 ? "" : "s"}
              </span>
              <span className="chip border-rose-400/40 bg-rose-400/10 text-rose-300">
                {expLosses} lose{expLosses === 1 ? "" : "s"}
              </span>
            </div>
          </div>
          <div className="space-y-1.5">
            {experiments.slice(0, 6).map((c) => (
              <div key={c.id} className="flex items-center justify-between gap-2 text-sm">
                <span className="truncate text-white/75">{c.experiment!.hypothesis}</span>
                <span
                  className={`chip shrink-0 text-[11px] ${
                    c.experiment!.result === "win"
                      ? "border-emerald-400/40 bg-emerald-400/10 text-emerald-300"
                      : c.experiment!.result === "lose"
                      ? "border-rose-400/40 bg-rose-400/10 text-rose-300"
                      : "border-white/15 text-white/50"
                  }`}
                >
                  {c.experiment!.result || "pending"}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {platformPerf.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {platformPerf.map((pf) => (
            <div
              key={pf.id}
              className="chip border-white/10 bg-white/[0.03] text-white/70"
              style={{ borderColor: `${pf.color}44` }}
            >
              <span>{pf.icon}</span>
              <span className="font-medium text-white">{pf.name}</span>
              <span className="text-white/40">·</span>
              <span>{fmt(pf.views)} views</span>
              <span className="text-white/40">·</span>
              <span>{pf.posts} posts</span>
            </div>
          ))}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        {perPillar.map((p, i) => (
          <motion.div
            key={p.id}
            className="card"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }}
          >
            <div className="mb-3 flex items-center gap-2">
              <span className="h-3 w-3 rounded-full" style={{ background: p.color }} />
              <h3 className="font-display font-semibold text-white">{p.name}</h3>
            </div>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <Stat label="Posts" value={String(p.posts)} />
              <Stat label="Views" value={fmt(p.views)} />
              <Stat label="Reach" value={fmt(p.reach)} />
              <Stat label="Avg ER" value={`${p.er}%`} />
            </div>
          </motion.div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <motion.div className="card" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}>
          <h3 className="mb-4 font-display text-lg font-semibold text-white">Views by Pillar</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={perPillar}>
                <XAxis dataKey="name" stroke="#ffffff40" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="#ffffff40" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => fmt(Number(v))} />
                <Tooltip
                  cursor={{ fill: "rgba(255,255,255,0.04)" }}
                  contentStyle={{ background: "#12121f", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 12 }}
                />
                <Bar dataKey="views" radius={[8, 8, 0, 0]}>
                  {perPillar.map((p) => (
                    <Cell key={p.id} fill={p.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

        <motion.div className="card" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
          <h3 className="mb-4 font-display text-lg font-semibold text-white">Views by Format</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={formatPerf} dataKey="views" nameKey="format" innerRadius={55} outerRadius={90} paddingAngle={3}>
                  {formatPerf.map((_, i) => (
                    <Cell key={i} fill={["#a855f7", "#22d3ee", "#f43f5e", "#34d399", "#fbbf24"][i % 5]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ background: "#12121f", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </motion.div>
      </div>

      <motion.div className="card" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}>
        <div className="mb-4 flex items-center justify-between">
          <h3 className="font-display text-lg font-semibold text-white">Performance Trend</h3>
          <span className="chip border-white/10 text-white/50">by week</span>
        </div>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={weeklyTrend}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
              <XAxis dataKey="week" stroke="#ffffff40" fontSize={11} tickLine={false} axisLine={false} />
              <YAxis yAxisId="left" stroke="#ffffff40" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => fmt(Number(v))} />
              <YAxis yAxisId="right" orientation="right" stroke="#ffffff40" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => `${v}%`} />
              <Tooltip contentStyle={{ background: "#12121f", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 12 }} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Line yAxisId="left" type="monotone" dataKey="views" name="Views" stroke="#22d3ee" strokeWidth={2.5} dot={{ r: 3 }} />
              <Line yAxisId="right" type="monotone" dataKey="er" name="Engagement %" stroke="#f43f5e" strokeWidth={2.5} dot={{ r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </motion.div>

      <motion.div className="card" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}>
        <div className="mb-4 flex items-center justify-between">
          <h3 className="font-display text-lg font-semibold text-white">Pillar Comparison</h3>
          {champion && champion.viewsPerPost > 0 && (
            <span className="chip border-amber-400/40 bg-amber-400/10 text-amber-300">
              <Crown size={14} /> {champion.name} leads
            </span>
          )}
        </div>
        <div className="space-y-2">
          {comparison.map((p, i) => {
            const max = comparison[0]?.viewsPerPost || 1;
            const ratio = Math.max(4, (p.viewsPerPost / max) * 100);
            return (
              <div key={p.id} className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                <div className="mb-2 flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2 font-medium text-white">
                    <span className="font-display text-white/30">#{i + 1}</span>
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: p.color }} />
                    {p.name}
                  </span>
                  <span className="flex items-center gap-3 text-white/60">
                    <span className="inline-flex items-center gap-1">
                      <Zap size={13} className="text-cyan-300" />
                      {fmt(p.viewsPerPost)}/post
                    </span>
                    <span>{p.er}% ER</span>
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-white/10">
                  <motion.div
                    className="h-full rounded-full"
                    style={{ background: p.color }}
                    initial={{ width: 0 }}
                    animate={{ width: `${ratio}%` }}
                    transition={{ duration: 0.7 }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </motion.div>

      <motion.div className="card" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}>
        <h3 className="mb-4 font-display text-lg font-semibold text-white">Top Performing Posts</h3>
        <div className="space-y-2">
          {topPosts.map((p, i) => {
            const pillar = pillarById(pillars, p.pillarId);
            return (
              <div key={p.id} className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3">
                <span className="font-display text-lg font-bold text-white/30">#{i + 1}</span>
                <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: pillar?.color }} />
                <span className="flex-1 truncate text-sm font-medium text-white">{p.title}</span>
                <span className="text-sm font-semibold text-white/70">{fmt(p.kpis.views)} views</span>
              </div>
            );
          })}
          {topPosts.length === 0 && <div className="text-sm text-white/40">Log posts to see rankings.</div>}
        </div>
      </motion.div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-white/10 bg-white/[0.03] p-2.5">
      <div className="text-[10px] uppercase tracking-wider text-white/40">{label}</div>
      <div className="mt-0.5 font-display text-lg font-bold text-white">{value}</div>
    </div>
  );
}
