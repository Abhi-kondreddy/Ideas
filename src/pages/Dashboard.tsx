import { motion, AnimatePresence } from "framer-motion";
import {
  Users,
  Eye,
  Flame,
  TrendingUp,
  CheckCircle2,
  Circle,
  Radio,
  BellRing,
  CalendarCheck,
  Plus,
} from "lucide-react";
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import StatCard from "../components/StatCard";
import PillarBadge from "../components/PillarBadge";
import { useStore, todayIso } from "../store/useStore";
import { useIntegrations } from "../store/useIntegrations";
import { useUI } from "../store/useUI";
import { aggregate, scopeOptions, normalizeScope } from "../insights";
import { fmt, pct, isoWeekKey, goalPacing } from "../lib";
import type { CreatorCheckin } from "../types";

const checkItems: { key: keyof CreatorCheckin; label: string }[] = [
  { key: "filmed", label: "Filmed" },
  { key: "edited", label: "Edited" },
  { key: "posted", label: "Posted" },
  { key: "engaged", label: "Engaged" },
  { key: "outreach", label: "Outreach" },
];

export default function Dashboard() {
  const {
    pillars,
    posts,
    kpiLog,
    content,
    checkins,
    goals,
    integrations,
    setCheckin,
    setPage,
    weeklyCheckItems,
    weeklyCheckins,
    toggleWeeklyCheckin,
    reminders,
    toggleReminder,
  } = useStore();
  const scopeRaw = useIntegrations((s) => s.scope);
  const setScope = useIntegrations((s) => s.setScope);
  const today = todayIso();
  const weekKey = isoWeekKey(today);

  // Content runway: how much scheduled, unposted content you have queued ahead.
  const runwayItems = content
    .filter((c) => c.status !== "posted" && c.targetDate && c.targetDate >= today)
    .sort((a, b) => (a.targetDate! < b.targetDate! ? -1 : 1));
  const runwayCount = runwayItems.length;
  const lastScheduled = runwayItems.at(-1)?.targetDate;
  const runwayDays = lastScheduled
    ? Math.max(
        0,
        Math.round(
          (new Date(`${lastScheduled}T00:00:00`).getTime() -
            new Date(`${today}T00:00:00`).getTime()) /
            86400000
        )
      )
    : 0;
  const runwayLow = runwayCount === 0 || runwayDays < 7;
  const openReminders = useUI((s) => s.openReminders);

  const weekProgress = weeklyCheckins[weekKey] || {};
  const weeklyDone = weeklyCheckItems.filter((i) => weekProgress[i.id]).length;
  const weeklyPct = weeklyCheckItems.length
    ? Math.round((weeklyDone / weeklyCheckItems.length) * 100)
    : 0;

  // Reminders due today (or overdue and still open) surface at the top.
  const todaysReminders = reminders
    .filter((r) => r.date <= today && (!r.done || r.date === today))
    .sort((a, b) => a.date.localeCompare(b.date));

  // Connected-account analytics, filtered by the shared scope.
  const scope = normalizeScope(integrations, scopeRaw);
  const options = scopeOptions(integrations);
  const insights = aggregate(integrations, scope);
  const live = insights.connectedCount > 0;
  const range = integrations.rangeDays;

  const checkin = checkins[today] || {};

  const goalRows = goals.map((g) => {
    const pacing = goalPacing(g);
    return {
      ...g,
      done: pacing.percent,
      eta: pacing.label === "Reached" ? "Reached 🎉" : pacing.label,
      onTrack: pacing.onTrack,
    };
  });

  // Sum the latest snapshot per platform that has data — works for any
  // user-defined platform, not just the seed ones.
  const platformIds = Array.from(new Set(kpiLog.map((k) => k.platform)));
  const latestByPlatform = platformIds.map((pf) =>
    kpiLog
      .filter((k) => k.platform === pf)
      .sort((a, b) => a.date.localeCompare(b.date))
      .at(-1)
  );

  const totalFollowers = latestByPlatform.reduce(
    (sum, latest) => sum + (latest?.followers || 0),
    0
  );

  // Weekly views is a per-snapshot weekly figure, so take the most recent
  // snapshot per platform instead of summing every snapshot in the window
  // (which double-counts platforms with more than one recent log).
  const weeklyViews = latestByPlatform.reduce(
    (sum, latest) => sum + (latest?.weeklyViews || 0),
    0
  );

  const postedThisWeek = posts.filter(
    (p) => p.publishedAt >= new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10)
  ).length;

  const chartData = (() => {
    const byDate: Record<string, number> = {};
    kpiLog.forEach((k) => {
      byDate[k.date] = (byDate[k.date] || 0) + k.followers;
    });
    return Object.entries(byDate)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, followers]) => ({
        date: date.slice(5),
        followers,
      }));
  })();

  // Growth chart: connected-account audience when available, else manual KPI log.
  const growth = live
    ? insights.audienceSeries.map((d) => ({ date: d.label, value: d.audience }))
    : chartData.map((d) => ({ date: d.date, value: d.followers }));
  const scopeLabel = options.find((o) => o.value === scope)?.label ?? "All accounts";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <motion.h1
            className="font-display text-3xl font-bold text-white"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
          >
            Welcome back, <span className="text-gradient">Creator</span>
          </motion.h1>
          <p className="mt-1 text-white/50">
            Your career across bodybuilding, lifestyle & travel — at a glance.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {live && (
            <select
              className="input w-auto"
              value={scope}
              onChange={(e) => setScope(e.target.value)}
              aria-label="Filter by account"
              title="Filter analytics by platform or account"
            >
              {options.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.icon} {o.label}
                </option>
              ))}
            </select>
          )}
          <button className="btn-primary" onClick={() => setPage("content")}>
            + New Content
          </button>
        </div>
      </div>

      <button
        onClick={() => setPage("content")}
        className={`card flex w-full items-center justify-between gap-3 text-left transition hover:border-white/20 ${
          runwayLow ? "border-amber-400/30 bg-amber-400/[0.05]" : ""
        }`}
      >
        <div className="flex items-center gap-3">
          <CalendarCheck size={18} className={runwayLow ? "text-amber-300" : "text-cyan-300"} />
          <div>
            <div className="font-display text-sm font-semibold text-white">Content runway</div>
            <div className="text-xs text-white/50">
              {runwayCount === 0
                ? "Nothing scheduled ahead — plan your next posts."
                : `${runwayCount} scheduled · last one in ${runwayDays} day${runwayDays === 1 ? "" : "s"}`}
            </div>
          </div>
        </div>
        <span
          className={`font-display text-2xl font-bold ${runwayLow ? "text-amber-300" : "text-white"}`}
        >
          {runwayCount === 0 ? "0d" : `${runwayDays}d`}
        </span>
      </button>

      <AnimatePresence>
        {todaysReminders.length > 0 && (
          <motion.div
            className="card border-amber-400/25 bg-amber-400/[0.04]"
            initial={{ opacity: 0, y: -8, height: 0 }}
            animate={{ opacity: 1, y: 0, height: "auto" }}
            exit={{ opacity: 0, y: -8, height: 0 }}
          >
            <div className="mb-3 flex items-center justify-between">
              <h3 className="flex items-center gap-2 font-display text-base font-semibold text-white">
                <BellRing size={17} className="text-amber-300" />
                Reminders for today
              </h3>
              <button className="btn-ghost !py-1.5 !text-xs" onClick={openReminders}>
                <Plus size={14} /> Manage
              </button>
            </div>
            <div className="space-y-2">
              {todaysReminders.map((r) => (
                <button
                  key={r.id}
                  onClick={() => toggleReminder(r.id)}
                  className={`flex w-full items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left text-sm font-medium transition ${
                    r.done
                      ? "border-emerald-400/40 bg-emerald-400/10 text-emerald-200"
                      : "border-amber-400/25 bg-white/[0.03] text-white/80 hover:bg-white/[0.06]"
                  }`}
                >
                  {r.done ? (
                    <CheckCircle2 size={18} className="shrink-0 text-emerald-400" />
                  ) : (
                    <Circle size={18} className="shrink-0 text-amber-300" />
                  )}
                  <span className={r.done ? "line-through opacity-70" : ""}>{r.text}</span>
                  {r.date < today && !r.done && (
                    <span className="ml-auto shrink-0 rounded-full border border-rose-400/40 bg-rose-400/10 px-2 py-0.5 text-[10px] text-rose-300">
                      overdue
                    </span>
                  )}
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {!live && (
        <button
          onClick={() => setPage("integrations")}
          className="flex w-full items-center gap-2 rounded-xl border border-dashed border-white/15 bg-white/[0.02] px-4 py-2.5 text-left text-sm text-white/50 transition hover:border-white/30 hover:text-white/80"
        >
          <Radio size={15} className="text-fuchsia-300" />
          Connect your YouTube channels and Instagram accounts for live stats — showing sample data for now.
        </button>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {live ? (
          <>
            <StatCard
              label="Total Audience"
              value={fmt(insights.audience)}
              sub={scope === "all" ? "all connected accounts" : scopeLabel}
              icon={<Users size={18} />}
              accent="#a855f7"
              delay={0.02}
            />
            <StatCard
              label="Views"
              value={fmt(insights.rangeViews)}
              sub={`YouTube · last ${range}d`}
              icon={<Eye size={18} />}
              accent="#ff3b30"
              delay={0.06}
            />
            <StatCard
              label="Reach"
              value={fmt(insights.rangeReach)}
              sub={`Instagram · last ${range}d`}
              icon={<Eye size={18} />}
              accent="#e1306c"
              delay={0.1}
            />
            <StatCard
              label="Audience Growth"
              value={`${insights.audienceDelta >= 0 ? "+" : ""}${fmt(insights.audienceDelta)}`}
              sub={`tracked change`}
              icon={<TrendingUp size={18} />}
              accent="#34d399"
              delay={0.14}
            />
          </>
        ) : (
          <>
            <StatCard
              label="Total Audience"
              value={fmt(totalFollowers)}
              sub="across all platforms"
              icon={<Users size={18} />}
              accent="#a855f7"
              delay={0.02}
            />
            <StatCard
              label="Weekly Views"
              value={fmt(weeklyViews)}
              sub="latest per platform"
              icon={<Eye size={18} />}
              accent="#22d3ee"
              delay={0.06}
            />
            <StatCard
              label="Posted / Week"
              value={postedThisWeek}
              sub="published pieces"
              icon={<Flame size={18} />}
              accent="#f43f5e"
              delay={0.1}
            />
            <StatCard
              label="In Pipeline"
              value={content.filter((c) => c.status !== "posted").length}
              sub="content items"
              icon={<TrendingUp size={18} />}
              accent="#34d399"
              delay={0.14}
            />
          </>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <motion.div
          className="card lg:col-span-2"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.16 }}
        >
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-display text-lg font-semibold text-white">
              Audience Growth
            </h3>
            {live ? (
              <span
                className={`chip ${
                  insights.audienceDelta >= 0
                    ? "border-emerald-400/40 bg-emerald-400/10 text-emerald-300"
                    : "border-rose-400/40 bg-rose-400/10 text-rose-300"
                }`}
              >
                <TrendingUp size={14} /> {insights.audienceDelta >= 0 ? "+" : ""}
                {fmt(insights.audienceDelta)}
              </span>
            ) : (
              <span className="chip border-emerald-400/40 bg-emerald-400/10 text-emerald-300">
                <TrendingUp size={14} /> trending up
              </span>
            )}
          </div>
          {growth.length > 1 ? (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={growth}>
                  <defs>
                    <linearGradient id="grad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#a855f7" stopOpacity={0.6} />
                      <stop offset="100%" stopColor="#a855f7" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="date" stroke="#ffffff40" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis stroke="#ffffff40" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => fmt(Number(v))} />
                  <Tooltip
                    contentStyle={{
                      background: "#12121f",
                      border: "1px solid rgba(255,255,255,0.1)",
                      borderRadius: 12,
                      color: "#fff",
                    }}
                  />
                  <Area type="monotone" dataKey="value" name="Audience" stroke="#a855f7" strokeWidth={2.5} fill="url(#grad)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex h-56 items-center justify-center text-center text-sm text-white/40">
              {live
                ? "Sync your accounts a few times to build a growth trend."
                : "No audience history yet."}
            </div>
          )}
        </motion.div>

        <motion.div
          className="card"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
        >
          <h3 className="mb-4 font-display text-lg font-semibold text-white">
            Today's Check-in
          </h3>
          <div className="space-y-2">
            {checkItems.map((item) => {
              const done = !!checkin[item.key];
              return (
                <button
                  key={item.key}
                  onClick={() => setCheckin(today, { [item.key]: !done })}
                  className={`flex w-full items-center gap-3 rounded-xl border px-3.5 py-2.5 text-sm font-medium transition ${
                    done
                      ? "border-emerald-400/40 bg-emerald-400/10 text-emerald-200"
                      : "border-white/10 bg-white/[0.03] text-white/60 hover:bg-white/[0.06]"
                  }`}
                >
                  {done ? (
                    <CheckCircle2 size={18} className="text-emerald-400" />
                  ) : (
                    <Circle size={18} />
                  )}
                  {item.label}
                </button>
              );
            })}
          </div>
        </motion.div>
      </div>

      <motion.div
        className="card"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.22 }}
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <h3 className="flex items-center gap-2 font-display text-lg font-semibold text-white">
            <CalendarCheck size={18} className="text-cyan-300" /> Weekly Check-in
          </h3>
          <div className="flex items-center gap-3">
            <span className="text-sm text-white/50">
              {weeklyDone}/{weeklyCheckItems.length} done
            </span>
            <button className="btn-ghost !py-1.5 !text-xs" onClick={() => setPage("settings")}>
              Edit
            </button>
          </div>
        </div>
        {weeklyCheckItems.length === 0 ? (
          <div className="text-sm text-white/40">
            No weekly habits yet — add some in Settings to track your weekly cadence.
          </div>
        ) : (
          <>
            <div className="mb-4 h-2 overflow-hidden rounded-full bg-white/10">
              <motion.div
                className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-fuchsia-500"
                initial={{ width: 0 }}
                animate={{ width: `${weeklyPct}%` }}
                transition={{ duration: 0.8, ease: "easeOut" }}
              />
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {weeklyCheckItems.map((item) => {
                const done = !!weekProgress[item.id];
                return (
                  <button
                    key={item.id}
                    onClick={() => toggleWeeklyCheckin(weekKey, item.id)}
                    className={`flex w-full items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left text-sm font-medium transition ${
                      done
                        ? "border-cyan-400/40 bg-cyan-400/10 text-cyan-100"
                        : "border-white/10 bg-white/[0.03] text-white/60 hover:bg-white/[0.06]"
                    }`}
                  >
                    {done ? (
                      <CheckCircle2 size={18} className="shrink-0 text-cyan-300" />
                    ) : (
                      <Circle size={18} className="shrink-0" />
                    )}
                    <span className={done ? "line-through opacity-80" : ""}>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </>
        )}
      </motion.div>

      <motion.div
        className="card"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.24 }}
      >
        <h3 className="mb-4 font-display text-lg font-semibold text-white">
          Weekly Cadence by Pillar
        </h3>
        <div className="grid gap-4 sm:grid-cols-3">
          {pillars.map((p) => {
            const posted = posts.filter(
              (x) =>
                x.pillarId === p.id &&
                x.publishedAt >=
                  new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10)
            ).length;
            const ratio = Math.min(100, (posted / (p.weeklyTarget || 1)) * 100);
            return (
              <div key={p.id} className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
                <div className="mb-3 flex items-center justify-between">
                  <PillarBadge pillar={p} />
                  <span className="text-sm text-white/60">
                    {posted}/{p.weeklyTarget}
                  </span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-white/10">
                  <motion.div
                    className="h-full rounded-full"
                    style={{ background: p.color }}
                    initial={{ width: 0 }}
                    animate={{ width: `${ratio}%` }}
                    transition={{ duration: 0.8, ease: "easeOut" }}
                  />
                </div>
                <div className="mt-2 text-xs text-white/40">
                  {ratio >= 100 ? "Target hit 🎉" : `${pct(ratio)} of weekly target`}
                </div>
              </div>
            );
          })}
        </div>
      </motion.div>

      <motion.div
        className="card"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.28 }}
      >
        <div className="mb-4 flex items-center justify-between">
          <h3 className="font-display text-lg font-semibold text-white">
            Goal Pacing & Drift
          </h3>
          <button className="btn-ghost !py-1.5 !text-xs" onClick={() => setPage("goals")}>
            Manage goals
          </button>
        </div>
        {goalRows.length === 0 ? (
          <div className="text-sm text-white/40">No goals yet — add one to see projected ETAs.</div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {goalRows.map((g) => (
              <div key={g.id} className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-medium text-white">{g.label}</span>
                  <span
                    className={`chip ${
                      g.onTrack
                        ? "border-emerald-400/40 bg-emerald-400/10 text-emerald-300"
                        : "border-amber-400/40 bg-amber-400/10 text-amber-300"
                    }`}
                  >
                    ETA {g.eta}
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-white/10">
                  <motion.div
                    className="h-full rounded-full bg-gradient-to-r from-fuchsia-500 to-cyan-400"
                    initial={{ width: 0 }}
                    animate={{ width: `${g.done}%` }}
                    transition={{ duration: 0.8 }}
                  />
                </div>
                <div className="mt-2 flex items-center justify-between text-xs text-white/40">
                  <span>{fmt(g.current)} / {fmt(g.target)}</span>
                  {g.deadline && <span>Target {g.deadline}</span>}
                </div>
              </div>
            ))}
          </div>
        )}
      </motion.div>
    </div>
  );
}

