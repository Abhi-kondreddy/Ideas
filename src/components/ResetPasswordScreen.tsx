import { useState, type FormEvent } from "react";
import { motion } from "framer-motion";
import { Loader2, Sparkles, CheckCircle2, KeyRound } from "lucide-react";
import * as cloud from "../cloudApi";
import PasswordInput from "./PasswordInput";

export default function ResetPasswordScreen({ token, onDone }: { token: string; onDone: () => void }) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const pw = password.trim();
    if (pw.length < 6) return setError("Password must be at least 6 characters.");
    if (pw !== confirm.trim()) return setError("Passwords don't match.");
    setBusy(true);
    setError(null);
    try {
      await cloud.resetPassword(token, pw);
      setDone(true);
    } catch (err: any) {
      setError(err?.message || "Could not reset password.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="grid min-h-screen place-items-center px-5 py-10"
      style={{
        backgroundImage:
          "radial-gradient(1200px 600px at 50% -10%, rgba(168,85,247,0.18), transparent), linear-gradient(180deg, #05060a, #0a0b12)",
      }}
    >
      <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }} className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-fuchsia-500 via-violet-500 to-cyan-400 shadow-glow">
            <Sparkles size={26} className="text-white" />
          </div>
          <h1 className="mt-4 font-display text-2xl font-bold text-white">Set a new password</h1>
        </div>

        {done ? (
          <div className="card space-y-4 text-center">
            <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-emerald-500/15 text-emerald-300">
              <CheckCircle2 size={22} />
            </div>
            <div className="text-sm text-white/70">Your password has been updated. You can now sign in with it.</div>
            <button className="btn-primary w-full" onClick={onDone}>
              Go to sign in
            </button>
          </div>
        ) : (
          <form onSubmit={submit} className="card space-y-4">
            <div>
              <label className="label">New password</label>
              <PasswordInput
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                autoFocus
              />
            </div>
            <div>
              <label className="label">Confirm password</label>
              <PasswordInput
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                placeholder="Re-enter password"
              />
            </div>

            {error && <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-300">{error}</div>}

            <button className="btn-primary w-full" type="submit" disabled={busy || !password || !confirm}>
              {busy ? (
                <>
                  <Loader2 size={16} className="animate-spin" /> Please wait…
                </>
              ) : (
                <>
                  <KeyRound size={16} /> Update Password
                </>
              )}
            </button>
            <button type="button" className="btn-ghost w-full" onClick={onDone}>
              Cancel
            </button>
          </form>
        )}
      </motion.div>
    </div>
  );
}
