import { useState, type FormEvent } from "react";
import { Loader2, KeyRound } from "lucide-react";
import Modal from "./Modal";
import PasswordInput from "./PasswordInput";
import { useAccount } from "../store/useAccount";
import * as cloud from "../cloudApi";

export default function ChangePasswordModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const token = useAccount((s) => s.token);
  const setToken = useAccount((s) => s.setToken);
  const [currentPassword, setCurrentPassword] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const reset = () => {
    setCurrentPassword("");
    setPassword("");
    setConfirm("");
    setError(null);
    setDone(false);
  };

  const close = () => {
    reset();
    onClose();
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy || !token) return;
    const pw = password.trim();
    if (!currentPassword) return setError("Enter your current password.");
    if (pw.length < 6) return setError("Password must be at least 6 characters.");
    if (pw !== confirm.trim()) return setError("Passwords don't match.");
    setBusy(true);
    setError(null);
    try {
      const res = await cloud.changePassword(token, currentPassword, pw);
      // The server re-issues a token (old one is revoked by the change); keep
      // the session alive by adopting it.
      if (res.token) setToken(res.token);
      setDone(true);
    } catch (err: any) {
      setError(err?.message || "Could not update password.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={close} title="Change password">
      {done ? (
        <div className="space-y-4 text-center">
          <div className="text-sm text-white/70">Your password has been updated.</div>
          <button className="btn-primary w-full" onClick={close}>
            Done
          </button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="label">Current password</label>
            <PasswordInput
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Your current password"
              autoFocus
            />
          </div>
          <div>
            <label className="label">New password</label>
            <PasswordInput
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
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

          <button
            className="btn-primary w-full"
            type="submit"
            disabled={busy || !currentPassword || !password || !confirm}
          >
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
        </form>
      )}
    </Modal>
  );
}
