import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Search, Loader2, MapPin } from "lucide-react";
import { searchPlaces, flagEmoji, type PlaceResult } from "../services/geo";

export default function LocationSearch({
  onSelect,
  placeholder = "Search a city or destination...",
}: {
  onSelect: (place: PlaceResult) => void;
  placeholder?: string;
}) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<PlaceResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const boxRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) {
      setResults([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    const t = setTimeout(async () => {
      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      try {
        const r = await searchPlaces(term, ctrl.signal);
        setResults(r);
        setOpen(true);
        setActive(0);
      } catch (e) {
        if ((e as any)?.name !== "AbortError") setResults([]);
      } finally {
        setLoading(false);
      }
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  const pick = (p: PlaceResult) => {
    onSelect(p);
    setQ("");
    setResults([]);
    setOpen(false);
  };

  return (
    <div className="relative" ref={boxRef}>
      <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5 focus-within:border-violet-400/60 focus-within:ring-2 focus-within:ring-violet-500/20">
        {loading ? (
          <Loader2 size={18} className="animate-spin text-white/40" />
        ) : (
          <Search size={18} className="text-white/40" />
        )}
        <input
          className="flex-1 bg-transparent text-sm text-white outline-none placeholder:text-white/30"
          value={q}
          placeholder={placeholder}
          onChange={(e) => setQ(e.target.value)}
          onFocus={() => results.length && setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(results.length - 1, a + 1)); }
            if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
            if (e.key === "Enter" && results[active]) { e.preventDefault(); pick(results[active]); }
          }}
        />
      </div>

      <AnimatePresence>
        {open && results.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="absolute left-0 right-0 top-full z-[80] mt-2 max-h-80 overflow-y-auto rounded-xl border border-white/15 bg-ink-900/95 p-1.5 shadow-[0_18px_50px_rgba(0,0,0,0.55)] backdrop-blur-xl"
          >
            <div className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-white/35">
              Search results
            </div>
            {results.map((r, i) => (
              <button
                key={`${r.id}-${i}`}
                onMouseEnter={() => setActive(i)}
                onClick={() => pick(r)}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition ${
                  i === active
                    ? "bg-white/12 text-white ring-1 ring-violet-400/35"
                    : "text-white/75 hover:bg-white/[0.06]"
                }`}
              >
                <span className="text-lg">{flagEmoji(r.countryCode)}</span>
                <span className="flex-1">
                  <span className="font-medium text-white">{r.name}</span>
                  <span className="ml-1.5 text-xs text-white/40">
                    {[r.admin1, r.country].filter(Boolean).join(", ")}
                  </span>
                </span>
                <MapPin size={14} className="text-white/25" />
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
