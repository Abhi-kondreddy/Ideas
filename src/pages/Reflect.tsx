import { useState } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  Plus,
  Trash2,
  Save,
  BookOpen,
  PenLine,
  Printer,
  ArrowLeft,
  Sparkles,
  Check,
  Quote,
  CalendarDays,
} from "lucide-react";
import { useStore } from "../store/useStore";
import ReflectionsPrint from "../components/ReflectionsPrint";
import { printDocument } from "../print";
import "../print.css";
import type { ReflectionEntry } from "../types";

const MOODS = ["🔥", "🚀", "😊", "😌", "😐", "😔", "😤", "💪", "🌱", "🎯"];

const longDate = (iso: string) =>
  new Date(iso).toLocaleDateString("default", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString("default", { month: "short", day: "numeric", year: "numeric" });

export default function Reflect() {
  const {
    reflectionQuestions,
    reflectionDraft,
    reflections,
    setReflectionQuestions,
    setReflectionDraft,
    clearReflectionDraft,
    saveReflection,
  } = useStore();

  const [view, setView] = useState<"write" | "diary">("write");
  const [editing, setEditing] = useState(false);
  const [draftQuestions, setDraftQuestions] = useState<string[]>(reflectionQuestions);
  const [mood, setMood] = useState<string>("");
  const [justSaved, setJustSaved] = useState(false);

  const answeredCount = reflectionQuestions.filter(
    (_, i) => (reflectionDraft[i] || "").trim().length > 0
  ).length;

  const saveQuestions = () => {
    const cleaned = draftQuestions.map((q) => q.trim()).filter(Boolean);
    // Preserve in-progress answers by matching each answer to its question text,
    // so reordering/removing/adding prompts never shifts answers onto the wrong
    // question (draft is stored by index).
    const answersByText: Record<string, string> = {};
    reflectionQuestions.forEach((q, i) => {
      const a = (reflectionDraft[i] || "").trim();
      if (a) answersByText[q] = reflectionDraft[i];
    });
    setReflectionQuestions(cleaned);
    clearReflectionDraft();
    cleaned.forEach((q, i) => {
      if (answersByText[q]) setReflectionDraft(i, answersByText[q]);
    });
    setEditing(false);
  };

  const onSave = () => {
    const ok = saveReflection(mood || undefined);
    if (!ok) return;
    setMood("");
    setJustSaved(true);
    setTimeout(() => setJustSaved(false), 2600);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">
            {view === "write" ? "Weekly Reflection" : "My "}
            {view === "diary" && <span className="text-gradient">Reflection Journal</span>}
          </h1>
          <p className="mt-1 text-white/50">
            {view === "write"
              ? "Pause, reflect, and save it to your journal."
              : `${reflections.length} entr${reflections.length === 1 ? "y" : "ies"} in your diary.`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {view === "write" ? (
            <button className="btn-ghost" onClick={() => setView("diary")}>
              <BookOpen size={16} /> View previous reflects
              {reflections.length > 0 && (
                <span className="grid h-5 min-w-[20px] place-items-center rounded-full bg-gradient-to-r from-fuchsia-500 to-cyan-400 px-1 text-[11px] font-bold text-white">
                  {reflections.length}
                </span>
              )}
            </button>
          ) : (
            <button className="btn-ghost" onClick={() => setView("write")}>
              <ArrowLeft size={16} /> Back to writing
            </button>
          )}
        </div>
      </div>

      <AnimatePresence mode="wait">
        {view === "write" ? (
          <motion.div
            key="write"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="space-y-5"
          >
            <WriteView
              questions={reflectionQuestions}
              draft={reflectionDraft}
              setDraft={setReflectionDraft}
              editing={editing}
              setEditing={setEditing}
              draftQuestions={draftQuestions}
              setDraftQuestions={setDraftQuestions}
              onSaveQuestions={saveQuestions}
              cancelEdit={() => {
                setDraftQuestions(reflectionQuestions);
                setEditing(false);
              }}
              mood={mood}
              setMood={setMood}
              onSave={onSave}
              answeredCount={answeredCount}
              justSaved={justSaved}
            />
          </motion.div>
        ) : (
          <motion.div
            key="diary"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
          >
            <DiaryView entries={reflections} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ============================ WRITE VIEW ============================
function WriteView({
  questions,
  draft,
  setDraft,
  editing,
  setEditing,
  draftQuestions,
  setDraftQuestions,
  onSaveQuestions,
  cancelEdit,
  mood,
  setMood,
  onSave,
  answeredCount,
  justSaved,
}: {
  questions: string[];
  draft: Record<number, string>;
  setDraft: (idx: number, answer: string) => void;
  editing: boolean;
  setEditing: (v: boolean) => void;
  draftQuestions: string[];
  setDraftQuestions: (q: string[]) => void;
  onSaveQuestions: () => void;
  cancelEdit: () => void;
  mood: string;
  setMood: (m: string) => void;
  onSave: () => void;
  answeredCount: number;
  justSaved: boolean;
}) {
  return (
    <>
      <AnimatePresence>
        {justSaved && (
          <motion.div
            initial={{ opacity: 0, y: -10, height: 0 }}
            animate={{ opacity: 1, y: 0, height: "auto" }}
            exit={{ opacity: 0, y: -10, height: 0 }}
            className="flex items-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-400/10 px-4 py-3 text-sm font-medium text-emerald-200"
          >
            <Check size={16} /> Saved to your journal — fresh page ready. ✨
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex justify-end">
        {editing ? (
          <div className="flex gap-2">
            <button className="btn-ghost" onClick={cancelEdit}>
              Cancel
            </button>
            <button className="btn-primary" onClick={onSaveQuestions}>
              <Save size={15} /> Save Questions
            </button>
          </div>
        ) : (
          <button className="btn-ghost" onClick={() => setEditing(true)}>
            <PenLine size={15} /> Edit Questions
          </button>
        )}
      </div>

      {editing ? (
        <motion.div className="card" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <h3 className="mb-4 font-display text-lg font-semibold text-white">Customize Prompts</h3>
          <div className="space-y-3">
            {draftQuestions.map((q, i) => (
              <div key={i} className="flex items-center gap-2">
                <input
                  className="input"
                  value={q}
                  onChange={(e) =>
                    setDraftQuestions(draftQuestions.map((x, idx) => (idx === i ? e.target.value : x)))
                  }
                />
                <button
                  className="text-white/30 transition hover:text-rose-400"
                  onClick={() => setDraftQuestions(draftQuestions.filter((_, idx) => idx !== i))}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </div>
          <button className="btn-ghost mt-3" onClick={() => setDraftQuestions([...draftQuestions, "New question"])}>
            <Plus size={15} /> Add Question
          </button>
        </motion.div>
      ) : (
        <>
          {/* Mood */}
          <div className="card">
            <div className="mb-3 flex items-center gap-2">
              <Sparkles size={16} className="text-fuchsia-300" />
              <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-white/60">
                How did this week feel?
              </h3>
            </div>
            <div className="flex flex-wrap gap-2">
              {MOODS.map((m) => (
                <button
                  key={m}
                  onClick={() => setMood(mood === m ? "" : m)}
                  className={`grid h-11 w-11 place-items-center rounded-xl border text-xl transition ${
                    mood === m
                      ? "scale-110 border-fuchsia-400/60 bg-fuchsia-500/20 shadow-[0_0_18px_rgba(217,70,239,0.35)]"
                      : "border-white/10 bg-white/[0.03] hover:bg-white/[0.07]"
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          {/* Prompts */}
          <div className="space-y-4">
            {questions.map((q, i) => {
              const value = draft[i] || "";
              const filled = value.trim().length > 0;
              return (
                <motion.div
                  key={i}
                  className="card relative overflow-hidden"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.05 }}
                  style={{ borderLeft: `3px solid ${filled ? "#22d3ee" : "rgba(255,255,255,0.08)"}` }}
                >
                  <label className="mb-2 flex items-center gap-2 font-display text-sm font-semibold text-white">
                    <Quote size={15} className="text-fuchsia-300" />
                    {q}
                  </label>
                  <textarea
                    className="input min-h-[110px]"
                    value={value}
                    onChange={(e) => setDraft(i, e.target.value)}
                    placeholder="Write your reflection..."
                  />
                </motion.div>
              );
            })}
            {questions.length === 0 && (
              <div className="card text-sm text-white/50">
                No questions yet. Click "Edit Questions" to add prompts.
              </div>
            )}
          </div>

          {/* Save */}
          {questions.length > 0 && (
            <div className="sticky bottom-4 z-10 flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-ink-900/80 p-3 backdrop-blur-xl">
              <span className="pl-1 text-sm text-white/50">
                {answeredCount > 0
                  ? `${answeredCount} of ${questions.length} answered`
                  : "Answer at least one prompt to save"}
              </span>
              <button
                className="btn-primary disabled:cursor-not-allowed disabled:opacity-50"
                onClick={onSave}
                disabled={answeredCount === 0}
              >
                <Save size={16} /> Save reflection
              </button>
            </div>
          )}
        </>
      )}
    </>
  );
}

// ============================ DIARY VIEW ============================
function DiaryView({ entries }: { entries: ReflectionEntry[] }) {
  const removeReflection = useStore((s) => s.removeReflection);
  const [openId, setOpenId] = useState<string | null>(null);

  const print = () => printDocument("printing-reflections");

  const now = new Date();
  const thisMonth = entries.filter((e) => {
    const d = new Date(e.createdAt);
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  }).length;
  const totalNotes = entries.reduce((s, e) => s + e.items.length, 0);

  if (entries.length === 0) {
    return (
      <div className="card flex flex-col items-center gap-3 py-16 text-center text-white/40">
        <BookOpen size={30} className="text-fuchsia-300/70" />
        <p className="text-sm">Your journal is empty. Write your first reflection and hit save.</p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Stats + print */}
      <div className="flex flex-wrap items-center gap-3">
        <StatChip label="Entries" value={entries.length} />
        <StatChip label="This month" value={thisMonth} />
        <StatChip label="Notes written" value={totalNotes} />
        <button className="btn-primary ml-auto" onClick={print}>
          <Printer size={16} /> Print journal
        </button>
      </div>

      {/* Entry cards */}
      <div className="grid gap-4 md:grid-cols-2">
        {entries.map((entry, idx) => {
          const isOpen = openId === entry.id;
          const preview = entry.items[0];
          return (
            <motion.div
              key={entry.id}
              layout
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(idx * 0.04, 0.3) }}
              className="group relative overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-white/[0.05] to-white/[0.02] p-5 transition hover:border-fuchsia-400/30"
            >
              {/* glow */}
              <div className="pointer-events-none absolute -right-16 -top-16 h-40 w-40 rounded-full bg-fuchsia-500/10 blur-2xl transition group-hover:bg-fuchsia-500/20" />

              <div className="relative mb-3 flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-fuchsia-500/30 to-cyan-400/20 text-2xl">
                    {entry.mood || "📝"}
                  </div>
                  <div>
                    <div className="font-display text-base font-bold text-white">{shortDate(entry.createdAt)}</div>
                    <div className="flex items-center gap-1 text-[11px] text-white/40">
                      <CalendarDays size={11} /> {longDate(entry.createdAt).split(",")[0]}
                    </div>
                  </div>
                </div>
                <button
                  className="text-white/20 transition hover:text-rose-400"
                  title="Delete entry"
                  onClick={() => {
                    if (confirm("Delete this reflection?")) removeReflection(entry.id);
                  }}
                >
                  <Trash2 size={15} />
                </button>
              </div>

              <div className="relative space-y-3">
                {(isOpen ? entry.items : entry.items.slice(0, 1)).map((it, i) => (
                  <div key={i}>
                    <div className="mb-1 flex items-start gap-1.5 text-xs font-semibold text-fuchsia-200/90">
                      <Quote size={12} className="mt-0.5 shrink-0" />
                      {it.question}
                    </div>
                    <p className={`whitespace-pre-wrap text-sm text-white/75 ${!isOpen ? "line-clamp-3" : ""}`}>
                      {it.answer}
                    </p>
                  </div>
                ))}
              </div>

              {entry.items.length > 1 && (
                <button
                  className="relative mt-3 text-xs font-medium text-cyan-300 transition hover:text-cyan-200"
                  onClick={() => setOpenId(isOpen ? null : entry.id)}
                >
                  {isOpen ? "Show less" : `Read all ${entry.items.length} answers →`}
                </button>
              )}
              {entry.items.length === 1 && preview && preview.answer.length > 160 && (
                <button
                  className="relative mt-3 text-xs font-medium text-cyan-300 transition hover:text-cyan-200"
                  onClick={() => setOpenId(isOpen ? null : entry.id)}
                >
                  {isOpen ? "Show less" : "Read more →"}
                </button>
              )}

              <div
                className="relative mt-4 h-1 w-full rounded-full opacity-60"
                style={{ background: "linear-gradient(to right, #d946ef, #22d3ee)" }}
              />
            </motion.div>
          );
        })}
      </div>

      {/* Hidden print document */}
      {createPortal(<ReflectionsPrint entries={entries} />, document.body)}
    </div>
  );
}

function StatChip({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-2">
      <span className="font-display text-xl font-bold text-gradient">{value}</span>
      <span className="text-xs uppercase tracking-wider text-white/40">{label}</span>
    </div>
  );
}
