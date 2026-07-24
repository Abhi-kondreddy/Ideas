import { motion } from "framer-motion";
import { UserCircle2, RefreshCw, Bell, BellRing } from "lucide-react";
import { useStore, todayIso } from "../store/useStore";
import { useAccount } from "../store/useAccount";
import { useIntegrations } from "../store/useIntegrations";
import { useUI } from "../store/useUI";
import RemindersModal from "./RemindersModal";

const titles: Record<string, string> = {
  ideacorner: "Idea Corner",
  settings: "Settings",
};

export default function TopBar() {
  const page = useStore((s) => s.page);
  const setPage = useStore((s) => s.setPage);
  const connectedCount = useStore(
    (s) => s.integrations.youtube.length + s.integrations.instagram.length
  );
  const accountEmail = useAccount((s) => s.email);
  const ytBusy = useIntegrations((s) => s.ytBusy);
  const igBusy = useIntegrations((s) => s.igBusy);
  const syncBusy = ytBusy || igBusy;

  const today = todayIso();
  const pendingToday = useStore(
    (s) => s.reminders.filter((r) => !r.done && r.date <= today).length
  );
  const remindersOpen = useUI((s) => s.remindersOpen);
  const openReminders = useUI((s) => s.openReminders);
  const closeReminders = useUI((s) => s.closeReminders);

  const syncAll = async () => {
    if (syncBusy) return;
    if (connectedCount === 0) {
      setPage("settings");
      return;
    }
    // Run providers in parallel; don't let one failure block the other.
    await Promise.allSettled([
      useIntegrations.getState().syncAllYouTube(true),
      useIntegrations.getState().syncAllInstagram(true),
    ]);
  };

  return (
    <div className="sticky top-0 z-30 flex items-center justify-between border-b border-white/10 bg-ink-900/70 px-5 py-3.5 backdrop-blur-xl">
      <div className="flex items-center gap-3">
        <motion.span
          key={page}
          initial={{ opacity: 0, x: -8 }}
          animate={{ opacity: 1, x: 0 }}
          className="font-display text-sm font-semibold uppercase tracking-wider text-white/60"
        >
          {titles[page]}
        </motion.span>
      </div>

      <div className="flex items-center gap-2">
        <button
          onClick={openReminders}
          title={pendingToday > 0 ? `${pendingToday} reminder${pendingToday === 1 ? "" : "s"} due` : "Reminders"}
          className={`chip transition hover:brightness-110 ${
            pendingToday > 0
              ? "border-amber-400/40 bg-amber-400/10 text-amber-200"
              : "border-white/10 bg-white/[0.03] text-white/60"
          }`}
        >
          {pendingToday > 0 ? <BellRing size={14} /> : <Bell size={14} />}
          <span className="hidden sm:inline">Reminders</span>
          {pendingToday > 0 && (
            <span className="grid h-4 min-w-[16px] place-items-center rounded-full bg-amber-400 px-1 text-[10px] font-bold text-ink-950">
              {pendingToday}
            </span>
          )}
        </button>
        <button
          onClick={syncAll}
          disabled={syncBusy}
          title={
            connectedCount === 0
              ? "Connect accounts to sync"
              : syncBusy
              ? "Syncing your integrations…"
              : "Sync all connected integrations"
          }
          className="chip border-emerald-400/40 bg-emerald-400/10 text-emerald-300 transition hover:brightness-110 disabled:opacity-70"
        >
          <RefreshCw size={13} className={syncBusy ? "animate-spin" : ""} />
          <span className="hidden sm:inline">{syncBusy ? "Syncing…" : "Sync"}</span>
          {connectedCount > 0 && <span className="text-emerald-200/70">{connectedCount}</span>}
        </button>
        <button
          onClick={() => setPage("settings")}
          className="chip border-violet-400/40 bg-violet-500/10 capitalize text-violet-200 transition hover:brightness-110"
          title="Open account settings"
        >
          <UserCircle2 size={14} /> {(accountEmail || "Account").split("@")[0]}
        </button>
      </div>

      <RemindersModal open={remindersOpen} onClose={closeReminders} />
    </div>
  );
}
