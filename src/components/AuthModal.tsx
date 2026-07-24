import { useState } from "react";
import { UserPlus, LogIn, Trash2, Lock } from "lucide-react";
import Modal from "./Modal";
import { useAuth } from "../store/useAuth";

export default function AuthModal() {
  const { users, currentUser, modalOpen, closeModal, create, switchTo, remove, hasPin } =
    useAuth();
  const [mode, setMode] = useState<"list" | "new">("list");
  const [name, setName] = useState("");
  const [pin, setPin] = useState("");
  const [pinFor, setPinFor] = useState<string | null>(null);
  const [pinInput, setPinInput] = useState("");
  const [error, setError] = useState("");

  const doSwitch = (userId: string) => {
    if (hasPin(userId)) {
      setPinFor(userId);
      setPinInput("");
      setError("");
      return;
    }
    switchTo(userId);
  };

  const confirmPin = () => {
    if (!pinFor) return;
    const ok = switchTo(pinFor, pinInput);
    if (!ok) setError("Incorrect PIN");
    else setPinFor(null);
  };

  const doCreate = () => {
    if (!name.trim()) {
      setError("Enter a profile name");
      return;
    }
    create(name.trim(), pin.trim() || undefined);
    setName("");
    setPin("");
    setMode("list");
  };

  return (
    <Modal open={modalOpen} title="Profiles" onClose={closeModal}>
      {pinFor ? (
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-sm text-white/70">
            <Lock size={16} /> Enter PIN for <b className="text-white">{pinFor}</b>
          </div>
          <input
            className="input"
            type="password"
            value={pinInput}
            onChange={(e) => setPinInput(e.target.value)}
            placeholder="PIN"
            autoFocus
            onKeyDown={(e) => e.key === "Enter" && confirmPin()}
          />
          {error && <div className="text-sm text-rose-400">{error}</div>}
          <div className="flex justify-end gap-2">
            <button className="btn-ghost" onClick={() => setPinFor(null)}>
              Back
            </button>
            <button className="btn-primary" onClick={confirmPin}>
              <LogIn size={15} /> Unlock
            </button>
          </div>
        </div>
      ) : mode === "new" ? (
        <div className="space-y-4">
          <div>
            <label className="label">Profile name</label>
            <input
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Abhi"
              autoFocus
            />
          </div>
          <div>
            <label className="label">PIN (optional)</label>
            <input
              className="input"
              type="password"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="Protect this profile"
            />
          </div>
          {error && <div className="text-sm text-rose-400">{error}</div>}
          <div className="flex justify-end gap-2">
            <button className="btn-ghost" onClick={() => setMode("list")}>
              Cancel
            </button>
            <button className="btn-primary" onClick={doCreate}>
              <UserPlus size={15} /> Create Profile
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          {users.map((u) => (
            <div
              key={u}
              className={`flex items-center gap-3 rounded-xl border px-3.5 py-3 ${
                u === currentUser
                  ? "border-violet-400/40 bg-violet-500/10"
                  : "border-white/10 bg-white/[0.03]"
              }`}
            >
              <div className="grid h-9 w-9 place-items-center rounded-lg bg-gradient-to-br from-fuchsia-500/40 to-cyan-400/30 font-display text-sm font-bold uppercase text-white">
                {u.slice(0, 1)}
              </div>
              <div className="flex-1">
                <div className="text-sm font-medium capitalize text-white">{u}</div>
                <div className="text-[11px] text-white/40">
                  {hasPin(u) ? "PIN protected" : "No PIN"}
                  {u === currentUser ? " · active" : ""}
                </div>
              </div>
              {u !== currentUser && (
                <button className="btn-ghost !py-1.5 !text-xs" onClick={() => doSwitch(u)}>
                  <LogIn size={14} /> Use
                </button>
              )}
              {u !== "guest" && u !== currentUser && (
                <button
                  className="rounded-lg p-2 text-white/30 transition hover:bg-white/10 hover:text-rose-400"
                  onClick={() => {
                    if (confirm(`Delete profile "${u}" and its local data?`)) remove(u);
                  }}
                >
                  <Trash2 size={15} />
                </button>
              )}
            </div>
          ))}
          <button className="btn-primary mt-2 w-full" onClick={() => { setMode("new"); setError(""); }}>
            <UserPlus size={16} /> New Profile
          </button>
        </div>
      )}
    </Modal>
  );
}
