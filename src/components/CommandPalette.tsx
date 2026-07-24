import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Search, CornerDownLeft } from "lucide-react";
import { useStore, todayIso } from "../store/useStore";
import { appForPage, appById } from "../apps";
import type { PageId } from "../types";

interface Result {
  id: string;
  label: string;
  kind: string;
  action: () => void;
}

const pageList: { id: PageId; label: string }[] = [
  { id: "ideacorner", label: "Idea Corner" },
  { id: "settings", label: "Settings" },
];

export default function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  // Select only the slices we need so the palette doesn't re-render on every
  // unrelated store mutation across the whole app.
  const setPage = useStore((s) => s.setPage);
  const activeApp = useStore((s) => s.activeApp);
  const content = useStore((s) => s.content);
  const posts = useStore((s) => s.posts);
  const ideas = useStore((s) => s.ideas);
  const goals = useStore((s) => s.goals);
  const collaborations = useStore((s) => s.collaborations);
  const pillars = useStore((s) => s.pillars);
  const addIdea = useStore((s) => s.addIdea);
  const addReminder = useStore((s) => s.addReminder);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
        setQ("");
        setActive(0);
      }
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  const results = useMemo<Result[]>(() => {
    const go = (id: PageId) => () => {
      setPage(id);
      setOpen(false);
    };
    const appPages = new Set(appById(activeApp).pages);
    const base: Result[] = pageList
      .filter((p) => appPages.has(p.id))
      .map((p) => {
        const appId = appForPage(p.id);
        return {
          id: `page-${p.id}`,
          label: `Go to ${p.label}`,
          kind: appId ? appById(appId).name : "Page",
          action: go(p.id),
        };
      });
    const contentResults: Result[] = content.map((c) => ({
      id: `c-${c.id}`,
      label: c.title,
      kind: "Content",
      action: go("ideacorner"),
    }));
    const postResults: Result[] = posts.map((p) => ({
      id: `p-${p.id}`,
      label: p.title,
      kind: "Post",
      action: go("ideacorner"),
    }));
    const ideaResults: Result[] = ideas.map((i) => ({
      id: `i-${i.id}`,
      label: i.text,
      kind: "Idea",
      action: go("ideacorner"),
    }));
    const goalResults: Result[] = goals.map((g) => ({
      id: `g-${g.id}`,
      label: g.label,
      kind: "Goal",
      action: go("ideacorner"),
    }));
    const collabResults: Result[] = collaborations.map((c) => ({
      id: `col-${c.id}`,
      label: c.campaign ? `${c.brand} — ${c.campaign}` : c.brand,
      kind: "Collab",
      action: go("ideacorner"),
    }));
    const all = [...base, ...contentResults, ...postResults, ...ideaResults, ...goalResults, ...collabResults];
    const query = q.trim().toLowerCase();
    if (!query) return all.slice(0, 8);

    // Quick-capture: turn whatever you typed into a new idea, reminder, or
    // content item without leaving the palette.
    const text = q.trim();
    const create: Result[] = [
      {
        id: "create-idea",
        label: `Capture idea: “${text}”`,
        kind: "New",
        action: () => {
          addIdea(text, pillars[0]?.id);
          setOpen(false);
        },
      },
      {
        id: "create-reminder",
        label: `Add reminder (today): “${text}”`,
        kind: "New",
        action: () => {
          addReminder({ text, date: todayIso() });
          setOpen(false);
        },
      },
    ];

    const matches = all.filter((r) => r.label.toLowerCase().includes(query)).slice(0, 9);
    return [...matches, ...create];
  }, [q, content, posts, ideas, goals, collaborations, setPage, activeApp, pillars, addIdea, addReminder]);

  useEffect(() => setActive(0), [q]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[60] flex items-start justify-center bg-black/60 p-4 pt-24 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setOpen(false)}
        >
          <motion.div
            className="glass w-full max-w-xl overflow-hidden rounded-2xl shadow-card"
            initial={{ y: 20, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 16, opacity: 0, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 320, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 border-b border-white/10 px-4 py-3.5">
              <Search size={18} className="text-white/40" />
              <input
                autoFocus
                className="flex-1 bg-transparent text-sm text-white outline-none placeholder:text-white/30"
                placeholder="Search content, posts, ideas, goals, pages..."
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(results.length - 1, a + 1)); }
                  if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
                  if (e.key === "Enter") { e.preventDefault(); results[active]?.action(); }
                }}
              />
              <span className="chip border-white/10 text-white/40">ESC</span>
            </div>
            <div className="max-h-80 overflow-y-auto p-2">
              {results.map((r, i) => (
                <button
                  key={r.id}
                  onMouseEnter={() => setActive(i)}
                  onClick={r.action}
                  className={`flex w-full items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm transition ${
                    i === active ? "bg-white/10 text-white" : "text-white/70 hover:bg-white/5"
                  }`}
                >
                  <span className="truncate">{r.label}</span>
                  <span className="flex items-center gap-2">
                    <span className="chip border-white/10 text-white/40">{r.kind}</span>
                    {i === active && <CornerDownLeft size={14} className="text-white/40" />}
                  </span>
                </button>
              ))}
              {results.length === 0 && (
                <div className="px-4 py-6 text-center text-sm text-white/40">No matches</div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
