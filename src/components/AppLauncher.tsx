import { motion } from "framer-motion";
import { X, ArrowRight } from "lucide-react";
import { APPS } from "../apps";
import type { AppId } from "../types";
import { useStore } from "../store/useStore";
import { useAccount } from "../store/useAccount";

// Full-screen launcher. Shown after login and reopened via the launcher button
// to switch workspaces. `onClose` is only provided once an app is active, in
// which case the launcher also behaves like a dismissible switch modal.
export default function AppLauncher({
  activeApp,
  onPick,
  onClose,
}: {
  activeApp: AppId;
  onPick: (id: AppId) => void;
  onClose?: () => void;
}) {
  const productions = useStore((s) => s.productions);
  const content = useStore((s) => s.content);
  const trips = useStore((s) => s.trips);
  const email = useAccount((s) => s.email);

  const stat = (id: AppId): string => {
    if (id === "production") {
      const active = productions.filter((p) => p.status !== "archived").length;
      return `${productions.length} project${productions.length === 1 ? "" : "s"}${
        active ? ` · ${active} active` : ""
      }`;
    }
    return `${content.length} content · ${trips.length} trip${trips.length === 1 ? "" : "s"}`;
  };

  return (
    <motion.div
      className="fixed inset-0 z-[60] overflow-y-auto"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      style={{
        backgroundImage:
          "radial-gradient(1200px 600px at 20% -10%, rgba(168,85,247,0.25), transparent), radial-gradient(1000px 500px at 100% 0%, rgba(34,211,238,0.18), transparent)",
      }}
    >
      <div className="absolute inset-0 bg-ink-950/85 backdrop-blur-xl" />

      <div className="relative mx-auto flex min-h-full max-w-4xl flex-col justify-center px-5 py-16">
        {onClose && (
          <button
            onClick={onClose}
            aria-label="Close launcher"
            className="absolute right-5 top-5 grid h-10 w-10 place-items-center rounded-xl border border-white/10 bg-white/[0.04] text-white/60 transition hover:text-white"
          >
            <X size={18} />
          </button>
        )}

        <div className="mb-10 text-center">
          <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-fuchsia-500 via-violet-500 to-cyan-400 font-display text-2xl font-bold text-white shadow-glow">
            C
          </div>
          <h1 className="font-display text-3xl font-bold text-white md:text-4xl">
            Choose your studio
          </h1>
          <p className="mt-2 text-sm text-white/50">
            {email ? `Signed in as ${email}` : "One account, all your studios"}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          {APPS.map((app, i) => {
            const isActive = app.id === activeApp;
            return (
              <motion.button
                key={app.id}
                onClick={() => onPick(app.id)}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.06, type: "spring", stiffness: 220, damping: 24 }}
                whileHover={{ y: -4 }}
                className="group relative overflow-hidden rounded-3xl border border-white/10 bg-white/[0.03] p-6 text-left transition hover:border-white/25"
              >
                <div
                  className={`pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-gradient-to-br ${app.gradient} opacity-25 blur-2xl transition group-hover:opacity-40`}
                />
                <div className="relative">
                  <div
                    className={`grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-br ${app.gradient} text-3xl shadow-glow`}
                  >
                    {app.emoji}
                  </div>
                  <div className="mt-4 flex items-center gap-2">
                    <h2 className="font-display text-xl font-bold text-white">{app.name}</h2>
                    {isActive && (
                      <span className="chip border-emerald-400/40 bg-emerald-400/10 text-[10px] text-emerald-300">
                        Current
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-white/55">{app.tagline}</p>
                  <div className="mt-4 flex items-center justify-between">
                    <span className="text-[11px] uppercase tracking-wider text-white/35">
                      {stat(app.id)}
                    </span>
                    <span className="inline-flex items-center gap-1 text-sm font-semibold text-white/70 transition group-hover:text-white">
                      Open <ArrowRight size={15} />
                    </span>
                  </div>
                </div>
              </motion.button>
            );
          })}
        </div>
      </div>
    </motion.div>
  );
}
