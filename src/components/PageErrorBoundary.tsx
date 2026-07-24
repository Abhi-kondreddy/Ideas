import { Component, type ErrorInfo, type ReactNode } from "react";
import { isChunkError, recoverFromChunkError } from "../chunkReload";

interface Props {
  children: ReactNode;
}
interface State {
  error: Error | null;
}

// Catches render-time failures (notably a lazy page chunk that failed to load
// after a deploy / flaky network) so the app shows a recovery UI instead of a
// blank screen. Chunk errors trigger a one-time auto-reload to fetch fresh assets.
export default class PageErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, _info: ErrorInfo) {
    if (isChunkError(error)) {
      // Returns true if it kicked off a reload; if not, we keep the fallback UI.
      recoverFromChunkError();
    }
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;

    const chunk = isChunkError(error);
    return (
      <div className="grid min-h-[50vh] place-items-center px-6 text-center">
        <div className="max-w-sm space-y-3">
          <div className="font-display text-lg font-semibold text-white">
            {chunk ? "Updating to the latest version…" : "Something went wrong"}
          </div>
          <p className="text-sm text-white/50">
            {chunk
              ? "A newer version is available. If this screen stays, tap reload."
              : "This page hit an unexpected error. Reloading usually fixes it."}
          </p>
          <button className="btn-primary" onClick={() => window.location.reload()}>
            Reload
          </button>
        </div>
      </div>
    );
  }
}
