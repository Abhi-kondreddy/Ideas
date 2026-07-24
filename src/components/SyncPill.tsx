import { AnimatePresence, motion } from "framer-motion";
import { Loader2, CheckCircle2, CloudOff, RefreshCw, UploadCloud } from "lucide-react";
import { useIsDirty } from "../store/useStore";
import { useAccount } from "../store/useAccount";
import { flushNow } from "../store/cloudSync";

export default function SyncPill() {
  const status = useAccount((s) => s.status);
  const sync = useAccount((s) => s.sync);
  const autoSync = useAccount((s) => s.autoSync);
  const dirty = useIsDirty();

  const visible = status === "authed" && (sync === "syncing" || sync === "error" || dirty);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          className="fixed bottom-20 right-4 z-[65] md:bottom-6"
          initial={{ opacity: 0, y: 20, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 20, scale: 0.9 }}
          transition={{ type: "spring", stiffness: 320, damping: 26 }}
        >
          {sync === "error" ? (
            <button
              onClick={() => flushNow()}
              className="glass flex items-center gap-2.5 rounded-full border border-rose-400/40 bg-rose-500/15 px-4 py-2.5 text-sm font-semibold text-rose-100 shadow-glow transition hover:brightness-110"
            >
              <CloudOff size={16} />
              <span>Sync failed — retry</span>
              <RefreshCw size={14} className="opacity-80" />
            </button>
          ) : sync === "syncing" ? (
            <div className="glass flex items-center gap-2.5 rounded-full border border-violet-400/40 bg-violet-500/15 px-4 py-2.5 text-sm font-semibold text-violet-100 shadow-glow">
              <Loader2 size={16} className="animate-spin" />
              <span>Saving…</span>
            </div>
          ) : dirty ? (
            <button
              onClick={() => flushNow()}
              className="glass flex items-center gap-2.5 rounded-full border border-violet-400/40 bg-violet-500/15 px-4 py-2.5 text-sm font-semibold text-violet-100 shadow-glow transition hover:brightness-110"
            >
              <UploadCloud size={16} />
              <span>{autoSync ? "Sync now" : "Sync changes"}</span>
            </button>
          ) : (
            <div className="glass flex items-center gap-2.5 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-4 py-2.5 text-sm font-semibold text-emerald-100 shadow-glow">
              <CheckCircle2 size={16} />
              <span>Saved</span>
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
