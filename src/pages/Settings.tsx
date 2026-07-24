import { useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  Palette,
  RotateCcw,
  LogOut,
  KeyRound,
  UserCircle2,
  Download,
  Upload,
  RefreshCw,
  Shuffle,
} from "lucide-react";
import { useStore } from "../store/useStore";
import { useAccount } from "../store/useAccount";
import { isOwner } from "../config";
import { adminExport } from "../cloudApi";
import ChangePasswordModal from "../components/ChangePasswordModal";
import type { AppState } from "../types";

const themes: { id: AppState["theme"]; label: string }[] = [
  { id: "aurora", label: "Aurora" },
  { id: "midnight", label: "Midnight" },
  { id: "sunset", label: "Sunset" },
];

export default function Settings() {
  const { theme, setTheme, resetAll } = useStore();
  const exportState = useStore((s) => s.exportState);
  const importState = useStore((s) => s.importState);
  const backupInputRef = useRef<HTMLInputElement>(null);

  const downloadBackup = () => {
    const data = {
      type: "creator-os-backup",
      exportedAt: new Date().toISOString(),
      state: exportState(),
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ideas-app-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const restoreBackup = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const state = parsed?.state ?? parsed;
        if (!state || typeof state !== "object") {
          alert("That file doesn't look like an Ideas app backup.");
          return;
        }
        if (
          confirm(
            "Restore this backup? It replaces your current data (and will sync)."
          )
        ) {
          importState(state);
        }
      } catch {
        alert("Could not read that file — invalid JSON.");
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-white">Settings</h1>
        <p className="mt-1 text-white/50">
          Manage your account, idea workspace appearance, and data.
        </p>
      </div>

      <AccountCard />

      <motion.div
        className="card"
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.05 }}
      >
        <h3 className="mb-2 flex items-center gap-2 font-display text-lg font-semibold text-white">
          <Palette size={18} /> Theme
        </h3>
        <p className="mb-4 text-sm text-white/50">
          A random theme is picked automatically each time you open the app. Pick
          one below to preview it now.
        </p>
        <div className="flex flex-wrap gap-3">
          {themes.map((t) => (
            <button
              key={t.id}
              onClick={() => setTheme(t.id)}
              className={`btn ${theme === t.id ? "btn-primary" : "btn-ghost"}`}
            >
              {t.label}
            </button>
          ))}
          <button
            className="btn-ghost"
            onClick={() => {
              const others = themes.filter((t) => t.id !== theme);
              const pick = (others.length ? others : themes)[
                Math.floor(Math.random() * (others.length || themes.length))
              ];
              setTheme(pick.id);
            }}
          >
            <Shuffle size={16} /> Surprise me
          </button>
        </div>
      </motion.div>

      <motion.div
        className="card border-rose-500/20"
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
      >
        <h3 className="mb-2 font-display text-lg font-semibold text-white">
          Data
        </h3>
        <p className="mb-4 text-sm text-white/50">
          Your data is saved to your account in the cloud and synced
          automatically. Reset replaces current data with the built-in sample
          state.
        </p>
        <div className="flex flex-wrap gap-2">
          <button className="btn-ghost" onClick={downloadBackup}>
            <Download size={16} /> Download backup
          </button>
          <button
            className="btn-ghost"
            onClick={() => backupInputRef.current?.click()}
          >
            <Upload size={16} /> Restore backup
          </button>
          <input
            ref={backupInputRef}
            type="file"
            accept="application/json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) restoreBackup(f);
              e.target.value = "";
            }}
          />
          <button
            className="btn-ghost border-rose-500/30 text-rose-300 hover:bg-rose-500/10"
            onClick={() => {
              if (confirm("Reset all data to the sample state?")) resetAll();
            }}
          >
            <RotateCcw size={16} /> Reset to Sample Data
          </button>
        </div>
      </motion.div>
    </div>
  );
}

function AccountCard() {
  const email = useAccount((s) => s.email);
  const autoSync = useAccount((s) => s.autoSync);
  const setAutoSync = useAccount((s) => s.setAutoSync);
  const logout = useAccount((s) => s.logout);
  const token = useAccount((s) => s.token);
  const [changeOpen, setChangeOpen] = useState(false);
  const [exporting, setExporting] = useState(false);

  const owner = isOwner(email);

  const exportAll = async () => {
    if (!token || exporting) return;
    setExporting(true);
    try {
      const data = await adminExport(token);
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `ideas-app-all-accounts-${new Date()
        .toISOString()
        .slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e: any) {
      alert(e?.message || "Export failed.");
    } finally {
      setExporting(false);
    }
  };

  return (
    <motion.div
      className="card"
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
    >
      <h3 className="mb-4 flex items-center gap-2 font-display text-lg font-semibold text-white">
        <UserCircle2 size={18} /> Account
      </h3>

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3">
        <span className="grid h-10 w-10 place-items-center rounded-lg bg-gradient-to-br from-fuchsia-500 via-violet-500 to-cyan-400 text-sm font-bold uppercase text-white">
          {(email || "?").slice(0, 1)}
        </span>
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold text-white">
            {email || "Signed in"}
          </div>
          <div className="text-xs text-white/40">Synced to the cloud</div>
        </div>
        <button className="btn-ghost ml-auto" onClick={() => setChangeOpen(true)}>
          <KeyRound size={16} /> Change password
        </button>
        <button
          className="btn-ghost border-rose-500/30 text-rose-300 hover:bg-rose-500/10"
          onClick={logout}
        >
          <LogOut size={16} /> Sign out
        </button>
      </div>

      <label className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3">
        <span className="flex items-center gap-2 text-sm text-white/70">
          <RefreshCw size={15} /> Auto-sync changes to the cloud
        </span>
        <input
          type="checkbox"
          className="h-5 w-5 accent-violet-500"
          checked={autoSync}
          onChange={(e) => setAutoSync(e.target.checked)}
        />
      </label>

      {owner && (
        <button className="btn-ghost mt-4" onClick={exportAll} disabled={exporting}>
          <Download size={16} />{" "}
          {exporting ? "Exporting…" : "Export all accounts (owner)"}
        </button>
      )}

      <ChangePasswordModal open={changeOpen} onClose={() => setChangeOpen(false)} />
    </motion.div>
  );
}
