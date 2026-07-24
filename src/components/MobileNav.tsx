import {
  Lightbulb,
  Settings,
} from "lucide-react";
import { useStore } from "../store/useStore";
import { appById } from "../apps";
import type { PageId } from "../types";

const nav: { id: PageId; label: string; icon: JSX.Element }[] = [
  { id: "ideacorner", label: "Idea Corner", icon: <Lightbulb size={20} /> },
  { id: "settings", label: "Settings", icon: <Settings size={20} /> },
];

export default function MobileNav() {
  const page = useStore((s) => s.page);
  const setPage = useStore((s) => s.setPage);
  const activeApp = useStore((s) => s.activeApp);

  const byId = new Map(nav.map((n) => [n.id, n]));
  // Cap to the first few pages so the bar stays usable; the launcher + Command
  // Palette cover the rest.
  const appNav = appById(activeApp)
    .pages.map((id) => byId.get(id))
    .filter((n): n is (typeof nav)[number] => !!n)
    .slice(0, 5);

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 flex items-center justify-around border-t border-white/10 bg-ink-900/90 px-2 py-2 backdrop-blur-xl md:hidden">
      {appNav.map((n) => (
        <button
          key={n.id}
          onClick={() => setPage(n.id)}
          aria-label={n.label}
          aria-current={page === n.id ? "page" : undefined}
          className={`rounded-lg p-2.5 transition ${
            page === n.id
              ? "bg-white/10 text-white"
              : "text-white/50 hover:text-white"
          }`}
        >
          {n.icon}
        </button>
      ))}
    </nav>
  );
}
