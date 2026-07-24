// Shared print trigger. Adds a generic `printing` body class plus a
// document-specific class, prints, then reliably cleans up (even if the
// browser's `afterprint` event never fires). The `printing` class is what
// hides the app (#root) in print.css, so a native Cmd+P without these classes
// simply prints the current page instead of a blank document.
export function printDocument(bodyClass: string, onCleanup?: () => void): void {
  if (typeof document === "undefined") return;
  const classes = ["printing", bodyClass];
  document.body.classList.add(...classes);
  let done = false;
  const cleanup = () => {
    if (done) return;
    done = true;
    document.body.classList.remove(...classes);
    window.removeEventListener("afterprint", cleanup);
    onCleanup?.();
  };
  window.addEventListener("afterprint", cleanup);
  window.print();
  // Safety net for browsers that don't fire afterprint.
  setTimeout(cleanup, 1000);
}
