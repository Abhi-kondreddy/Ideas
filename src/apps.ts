import type { AppId, PageId } from "./types";

export interface AppDef {
  id: AppId;
  name: string;
  tagline: string;
  emoji: string;
  gradient: string; // tailwind gradient classes for the launcher card
  home: PageId; // page shown when the app is opened
  pages: PageId[]; // pages (and nav order) available inside this app
}

// The two workspaces the launcher switches between. `calendar` and `settings`
// intentionally appear in both apps — opening them must not flip the active app
// (see appForPage below, which returns undefined for shared pages).
export const APPS: AppDef[] = [
  {
    id: "idea",
    name: "Idea Corner",
    tagline: "Validate and solidify your ideas",
    emoji: "💡",
    gradient: "from-amber-400 via-yellow-500 to-orange-500",
    home: "ideacorner",
    pages: ["ideacorner", "settings"],
  },
];

export const DEFAULT_APP: AppId = "idea";

export const appById = (id: AppId): AppDef =>
  APPS.find((a) => a.id === id) || APPS[0];

// Pages that live in more than one app must not change the active app when
// opened (e.g. Calendar, Settings). Only return an app for pages unique to it.
const SHARED_PAGES = new Set<PageId>(
  (() => {
    const counts = new Map<PageId, number>();
    for (const app of APPS)
      for (const p of app.pages) counts.set(p, (counts.get(p) || 0) + 1);
    return [...counts.entries()].filter(([, n]) => n > 1).map(([p]) => p);
  })()
);

export function appForPage(page: PageId): AppId | undefined {
  if (SHARED_PAGES.has(page)) return undefined;
  return APPS.find((a) => a.pages.includes(page))?.id;
}
