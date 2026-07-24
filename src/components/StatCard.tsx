import { motion } from "framer-motion";
import type { ReactNode } from "react";

export default function StatCard({
  label,
  value,
  sub,
  icon,
  accent = "#a855f7",
  delay = 0,
}: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  icon?: ReactNode;
  accent?: string;
  delay?: number;
}) {
  return (
    <motion.div
      className="card glass-hover relative overflow-hidden"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, type: "spring", stiffness: 220, damping: 24 }}
    >
      <div
        className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full opacity-30 blur-2xl"
        style={{ background: accent }}
      />
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-white/40">
          {label}
        </span>
        {icon && <span style={{ color: accent }}>{icon}</span>}
      </div>
      <div className="mt-2 font-display text-3xl font-bold text-white">
        {value}
      </div>
      {sub && <div className="mt-1 text-sm text-white/50">{sub}</div>}
    </motion.div>
  );
}
