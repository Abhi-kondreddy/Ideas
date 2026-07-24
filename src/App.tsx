import { lazy, Suspense, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import Sidebar from "./components/Sidebar";
import MobileNav from "./components/MobileNav";
import TopBar from "./components/TopBar";
// Pages are code-split so the initial bundle stays small; each loads on demand.
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Content = lazy(() => import("./pages/Content"));
const Calendar = lazy(() => import("./pages/Calendar"));
const Posts = lazy(() => import("./pages/Posts"));
const Analytics = lazy(() => import("./pages/Analytics"));
const Monetization = lazy(() => import("./pages/Monetization"));
const Collabs = lazy(() => import("./pages/Collabs"));
const Goals = lazy(() => import("./pages/Goals"));
const Reflect = lazy(() => import("./pages/Reflect"));
const Trips = lazy(() => import("./pages/Trips"));
const IdeaCorner = lazy(() => import("./pages/IdeaCorner"));
const Integrations = lazy(() => import("./pages/Integrations"));
const Settings = lazy(() => import("./pages/Settings"));
import CommandPalette from "./components/CommandPalette";
import PageErrorBoundary from "./components/PageErrorBoundary";
import LoginScreen from "./components/LoginScreen";
import ResetPasswordScreen from "./components/ResetPasswordScreen";
import SyncPill from "./components/SyncPill";
import { useStore } from "./store/useStore";
import { useAccount } from "./store/useAccount";
import { initAutoSync, pullFromCloud } from "./store/cloudSync";
import { useIntegrations } from "./store/useIntegrations";
import { appById } from "./apps";
import { themeGradients } from "./lib";
import type { AppState } from "./types";

function randomizeTheme() {
  const ids = Object.keys(themeGradients) as AppState["theme"][];
  if (!ids.length) return;
  const pick = ids[Math.floor(Math.random() * ids.length)];
  useStore.getState().setTheme(pick);
}

const pageMap = {
  dashboard: Dashboard,
  content: Content,
  calendar: Calendar,
  posts: Posts,
  analytics: Analytics,
  monetization: Monetization,
  collabs: Collabs,
  goals: Goals,
  reflect: Reflect,
  trips: Trips,
  ideacorner: IdeaCorner,
  integrations: Integrations,
  settings: Settings,
};

export default function App() {
  const page = useStore((s) => s.page);
  const setPage = useStore((s) => s.setPage);
  const activeApp = useStore((s) => s.activeApp);
  const theme = useStore((s) => s.theme);
  const Page = pageMap[page as keyof typeof pageMap] ?? IdeaCorner;
  const accountStatus = useAccount((s) => s.status);
  const token = useAccount((s) => s.token);

  // A password-reset link (?reset=<token>) opens the reset screen regardless of
  // sign-in state; capture it once on load.
  const [resetToken, setResetToken] = useState<string | null>(() => {
    try {
      return new URLSearchParams(window.location.search).get("reset");
    } catch {
      return null;
    }
  });

  const clearResetToken = () => {
    setResetToken(null);
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete("reset");
      window.history.replaceState({}, "", url.toString());
    } catch {
      /* ignore */
    }
  };

  // Restore any saved session and start the auto-save subscription once.
  useEffect(() => {
    useAccount.getState().hydrate();
    initAutoSync();
  }, []);

  // Whenever we become authenticated (login, signup, or reload with a valid
  // token), pull the account's data from the cloud (cloud is source of truth).
  // Then pick a fresh theme at random so each app load looks a little different
  // (theme is cosmetic and excluded from cloud sync, so this never marks dirty).
  useEffect(() => {
    if (accountStatus === "authed" && token) {
      void pullFromCloud(token).finally(randomizeTheme);
    }
  }, [accountStatus, token]);

  // Guard against persisted pages from other apps (from old shared-state sessions).
  useEffect(() => {
    const allowed = new Set(appById(activeApp).pages);
    if (!allowed.has(page)) setPage(appById(activeApp).home);
  }, [activeApp, page, setPage]);

  // Silently refresh stale connected-account data once on app load (no prompts;
  // guarded by a staleness window inside refreshStale).
  useEffect(() => {
    useIntegrations.getState().refreshStale();
  }, []);

  if (resetToken) {
    return <ResetPasswordScreen token={resetToken} onDone={clearResetToken} />;
  }

  if (accountStatus === "loading") {
    return (
      <div className="grid min-h-screen place-items-center bg-ink-950 text-white/40">
        <span className="text-sm">Loading…</span>
      </div>
    );
  }

  if (accountStatus === "anon") return <LoginScreen />;

  return (
    <div
      className="min-h-screen"
      style={{ backgroundImage: themeGradients[theme] }}
    >
      <div className="flex">
        <Sidebar />
        <div className="flex min-h-screen flex-1 flex-col">
          <TopBar />
          <main className="flex-1 px-5 pb-24 pt-6 md:px-8 md:pb-8">
            <div className="mx-auto max-w-6xl">
              <AnimatePresence mode="wait">
                <motion.div
                  key={page}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.25 }}
                >
                  <PageErrorBoundary key={page}>
                    <Suspense
                      fallback={
                        <div className="grid min-h-[40vh] place-items-center text-sm text-white/40">
                          Loading…
                        </div>
                      }
                    >
                      <Page />
                    </Suspense>
                  </PageErrorBoundary>
                </motion.div>
              </AnimatePresence>
            </div>
          </main>
        </div>
      </div>
      <MobileNav />
      <CommandPalette />
      <SyncPill />
    </div>
  );
}
