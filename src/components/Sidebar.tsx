import { motion } from "framer-motion";
import {
  Lightbulb,
  Settings,
} from "lucide-react";
import { useStore } from "../store/useStore";
import { appById } from "../apps";
import type { PageId } from "../types";

const nav: { id: PageId; label: string; icon: JSX.Element }[] = [
  { id: "ideacorner", label: "Idea Corner", icon: <Lightbulb size={18} /> },
  { id: "settings", label: "Settings", icon: <Settings size={18} /> },
];

export default function Sidebar() {
  const page = useStore((s) => s.page);
  const setPage = useStore((s) => s.setPage);
  const activeApp = useStore((s) => s.activeApp);

  const app = appById(activeApp);
  const byId = new Map(nav.map((n) => [n.id, n]));
  const appNav = app.pages
    .map((id) => byId.get(id))
    .filter((n): n is (typeof nav)[number] => !!n);

  return (
    <aside className="sticky top-0 hidden h-screen w-64 flex-col gap-2 border-r border-white/10 bg-white/[0.02] p-4 md:flex">
      <div className="mb-6 flex items-center gap-3 rounded-xl px-2 py-2 pt-2 text-left">
        <div
          className={`grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br ${app.gradient} font-display text-lg font-bold text-white shadow-glow`}
        >
          {app.emoji}
        </div>
        <div className="min-w-0 flex-1">
          <div className="truncate font-display text-sm font-bold leading-tight text-white">
            {app.name}
          </div>
          <div className="text-[10px] uppercase tracking-widest text-white/40">
            single app
          </div>
        </div>
      </div>

      <nav className="flex flex-col gap-1">
        {appNav.map((n) => {
          const active = page === n.id;
          return (
            <button
              key={n.id}
              onClick={() => setPage(n.id)}
              aria-current={active ? "page" : undefined}
              className={`relative flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                active
                  ? "text-white"
                  : "text-white/55 hover:bg-white/[0.05] hover:text-white"
              }`}
            >
              {active && (
                <motion.span
                  layoutId="activeNav"
                  className="absolute inset-0 rounded-xl border border-white/10 bg-gradient-to-r from-fuchsia-500/20 via-violet-500/15 to-cyan-400/10"
                  transition={{ type: "spring", stiffness: 320, damping: 28 }}
                />
              )}
              <span className="relative z-10">{n.icon}</span>
              <span className="relative z-10">{n.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="mt-auto space-y-2">
        <div className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs text-white/40">
          Press{" "}
          <span className="chip border-white/10 text-white/60">⌘K</span> to
          search
        </div>
        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3 text-xs text-white/50">
          <div className="mb-1 font-semibold text-white/70">Momentum</div>
          Keep your weekly cadence green across all pillars.
        </div>
      </div>
    </aside>
  );
}
