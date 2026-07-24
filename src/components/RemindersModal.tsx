import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import Modal from "./Modal";
import { useStore, todayIso } from "../store/useStore";
import type { Reminder } from "../types";

export default function RemindersModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const reminders = useStore((s) => s.reminders);
  const addReminder = useStore((s) => s.addReminder);
  const toggleReminder = useStore((s) => s.toggleReminder);
  const removeReminder = useStore((s) => s.removeReminder);
  const today = todayIso();
  const [text, setText] = useState("");
  const [date, setDate] = useState(today);

  const add = () => {
    if (!text.trim()) return;
    addReminder({ text: text.trim(), date: date || today });
    setText("");
    setDate(today);
  };

  const sorted = [...reminders].sort(
    (a, b) => a.date.localeCompare(b.date) || Number(a.done) - Number(b.done)
  );
  const fmtDate = (d: string) => {
    const label = new Date(`${d}T00:00:00`).toLocaleDateString("default", {
      weekday: "short",
      month: "short",
      day: "numeric",
    });
    if (d === today) return `Today · ${label}`;
    return label;
  };

  return (
    <Modal
      open={open}
      title="Reminders"
      onClose={onClose}
      footer={
        <button className="btn-primary" onClick={onClose}>
          Done
        </button>
      }
    >
      <div className="rounded-xl border border-dashed border-white/10 p-3">
        <label className="label">New reminder</label>
        <div className="flex flex-wrap items-end gap-2">
          <input
            className="input flex-1 min-w-[160px]"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="e.g. Send Gymshark deliverables"
            onKeyDown={(e) => e.key === "Enter" && add()}
            autoFocus
          />
          <input
            type="date"
            className="input w-auto"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
          <button className="btn-primary" onClick={add}>
            <Plus size={16} /> Add
          </button>
        </div>
      </div>

      <div className="mt-4 max-h-72 space-y-1.5 overflow-y-auto">
        {sorted.length === 0 && (
          <div className="py-6 text-center text-sm text-white/40">No reminders yet.</div>
        )}
        {sorted.map((r: Reminder) => (
          <div
            key={r.id}
            className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.02] p-2"
          >
            <button
              onClick={() => toggleReminder(r.id)}
              className={`grid h-5 w-5 shrink-0 place-items-center rounded border ${
                r.done
                  ? "border-emerald-400 bg-emerald-400/20 text-emerald-300"
                  : "border-white/20 text-transparent hover:border-white/50"
              }`}
            >
              ✓
            </button>
            <div className="min-w-0 flex-1">
              <div className={`truncate text-sm ${r.done ? "text-white/40 line-through" : "text-white/80"}`}>
                {r.text}
              </div>
              <div
                className={`text-[11px] ${
                  r.date < today && !r.done ? "text-rose-300" : "text-white/40"
                }`}
              >
                {fmtDate(r.date)}
                {r.date < today && !r.done ? " · overdue" : ""}
              </div>
            </div>
            <button
              className="text-white/30 transition hover:text-rose-400"
              onClick={() => removeReminder(r.id)}
            >
              <Trash2 size={14} />
            </button>
          </div>
        ))}
      </div>
    </Modal>
  );
}
