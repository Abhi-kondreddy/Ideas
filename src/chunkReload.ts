// Shared recovery for stale lazy-chunk failures (after a deploy or flaky
// network). Used by the global listeners in main.tsx and the PageErrorBoundary.
const CHUNK_RELOAD_KEY = "creator-os-chunk-reload-at";

export function isChunkError(err: unknown): boolean {
  const m = String((err as Error)?.message || err || "").toLowerCase();
  return (
    m.includes("failed to fetch dynamically imported module") ||
    m.includes("importing a module script failed") ||
    m.includes("error loading dynamically imported module") ||
    m.includes("failed to load module script") ||
    m.includes("dynamically imported module")
  );
}

// Reload to fetch fresh assets, but only if we haven't just reloaded — a
// time-based guard lets every genuine failure self-heal once without looping.
export function recoverFromChunkError(): boolean {
  try {
    const last = Number(sessionStorage.getItem(CHUNK_RELOAD_KEY) || 0);
    if (Date.now() - last > 10000) {
      sessionStorage.setItem(CHUNK_RELOAD_KEY, String(Date.now()));
      window.location.reload();
      return true;
    }
  } catch {
    window.location.reload();
    return true;
  }
  return false;
}
