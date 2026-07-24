import { useState } from "react";
import { motion } from "framer-motion";
import { Plus, Trash2, Target } from "lucide-react";
import Modal from "../components/Modal";
import { RefreshCw } from "lucide-react";
import { useStore } from "../store/useStore";
import { fmt, goalPacing } from "../lib";
import type { Goal } from "../types";

// Latest snapshot in a list ordered by date.
const latest = <T extends { date: string }>(arr: T[]): T | undefined =>
  arr.length ? [...arr].sort((a, b) => a.date.localeCompare(b.date)).at(-1) : undefined;

export default function Goals() {
  const { goals, addGoal, updateGoal, removeGoal } = useStore();
  const integrations = useStore((s) => s.integrations);
  const posts = useStore((s) => s.posts);

  // Live totals from connected accounts, per goal metric.
  const liveValue = (metric: Goal["metric"]): number | null => {
    if (metric === "followers") {
      const yt = integrations.youtube.reduce((s, c) => s + (latest(c.snapshots)?.subscribers || 0), 0);
      const ig = integrations.instagram.reduce((s, a) => s + (latest(a.snapshots)?.followers || 0), 0);
      const total = yt + ig;
      return total > 0 ? total : null;
    }
    if (metric === "views") {
      const yt = integrations.youtube.reduce((s, c) => s + (latest(c.snapshots)?.totalViews || 0), 0);
      return yt > 0 ? yt : null;
    }
    if (metric === "posts") {
      return posts.length > 0 ? posts.length : null;
    }
    return null;
  };
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    label: "",
    metric: "followers" as Goal["metric"],
    target: "",
    baseline: "",
    current: "",
    deadline: "",
  });

  const submit = () => {
    if (!form.label.trim()) return;
    addGoal({
      label: form.label.trim(),
      metric: form.metric,
      target: Number(form.target) || 0,
      baseline: Number(form.baseline) || 0,
      current: Number(form.current) || 0,
      deadline: form.deadline || undefined,
    });
    setForm({ label: "", metric: "followers", target: "", baseline: "", current: "", deadline: "" });
    setOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">Growth Goals</h1>
          <p className="mt-1 text-white/50">Track pacing and predicted arrival.</p>
        </div>
        <button className="btn-primary" onClick={() => setOpen(true)}>
          <Plus size={16} /> New Goal
        </button>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {goals.map((g, i) => {
          const pacing = goalPacing(g);
          const done = pacing.percent;
          const eta = pacing.label;
          const onTrack = pacing.onTrack;
          return (
            <motion.div
              key={g.id}
              layout
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
              className="card"
            >
              <div className="mb-3 flex items-start justify-between">
                <div className="flex items-center gap-2">
                  <div className="grid h-9 w-9 place-items-center rounded-lg bg-gradient-to-br from-fuchsia-500/30 to-cyan-400/20 text-violet-300">
                    <Target size={18} />
                  </div>
                  <div>
                    <h3 className="font-display font-semibold text-white">{g.label}</h3>
                    <div className="text-xs text-white/40">
                      {fmt(g.current)} / {fmt(g.target)} {g.metric}
                    </div>
                  </div>
                </div>
                <button
                  className="text-white/30 transition hover:text-rose-400"
                  aria-label={`Delete goal ${g.label}`}
                  onClick={() => {
                    if (confirm(`Delete goal "${g.label}"?`)) removeGoal(g.id);
                  }}
                >
                  <Trash2 size={16} />
                </button>
              </div>

              <div className="h-2.5 overflow-hidden rounded-full bg-white/10">
                <motion.div
                  className="h-full rounded-full bg-gradient-to-r from-fuchsia-500 to-cyan-400"
                  initial={{ width: 0 }}
                  animate={{ width: `${done}%` }}
                  transition={{ duration: 0.8 }}
                />
              </div>

              <div className="mt-3 flex items-center justify-between text-sm">
                <span className="text-white/50">{Math.round(done)}% complete</span>
                <span className={`chip ${onTrack ? "border-emerald-400/40 bg-emerald-400/10 text-emerald-300" : "border-amber-400/40 bg-amber-400/10 text-amber-300"}`}>
                  ETA {eta}
                </span>
              </div>
              {g.deadline && (
                <div className="mt-2 text-xs text-white/40">Target date: {g.deadline}</div>
              )}

              <div className="mt-3">
                <label className="label">Update current value</label>
                <input
                  type="number"
                  className="input"
                  value={g.current}
                  onChange={(e) => updateGoal(g.id, { current: Number(e.target.value) || 0 })}
                />
                {(() => {
                  const live = liveValue(g.metric);
                  if (live == null || live === g.current) return null;
                  return (
                    <button
                      className="btn-ghost mt-2 !py-1.5 !text-xs"
                      onClick={() => updateGoal(g.id, { current: live })}
                    >
                      <RefreshCw size={13} /> Use {fmt(live)} from connected accounts
                    </button>
                  );
                })()}
              </div>
            </motion.div>
          );
        })}
      </div>

      <Modal
        open={open}
        title="New Growth Goal"
        onClose={() => setOpen(false)}
        footer={
          <>
            <button className="btn-ghost" onClick={() => setOpen(false)}>Cancel</button>
            <button className="btn-primary" onClick={submit}>Create Goal</button>
          </>
        }
      >
        <div>
          <label className="label">Goal</label>
          <input className="input" value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} placeholder="Hit 25k subscribers" autoFocus />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Metric</label>
            <select className="input" value={form.metric} onChange={(e) => setForm({ ...form, metric: e.target.value as Goal["metric"] })}>
              <option value="followers">Followers</option>
              <option value="views">Views</option>
              <option value="posts">Posts</option>
            </select>
          </div>
          <div>
            <label className="label">Deadline</label>
            <input type="date" className="input" value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} />
          </div>
          <div>
            <label className="label">Baseline</label>
            <input type="number" className="input" value={form.baseline} onChange={(e) => setForm({ ...form, baseline: e.target.value })} />
          </div>
          <div>
            <label className="label">Current</label>
            <input type="number" className="input" value={form.current} onChange={(e) => setForm({ ...form, current: e.target.value })} />
          </div>
          <div>
            <label className="label">Target</label>
            <input type="number" className="input" value={form.target} onChange={(e) => setForm({ ...form, target: e.target.value })} />
          </div>
        </div>
      </Modal>
    </div>
  );
}
