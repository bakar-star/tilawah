"use client";

const pendingReaderUrlUpdates = new Map<string, number>();

function currentReaderLocation() {
  return `${window.location.pathname}${window.location.search}`;
}

/** Update the reader's shareable URL without treating its own state sync as a new route. */
export function replaceReaderUrl(href: string) {
  const before = currentReaderLocation();
  window.history.replaceState(null, "", href);
  const after = currentReaderLocation();
  if (after === before) return;

  const previousTimer = pendingReaderUrlUpdates.get(after);
  if (previousTimer) window.clearTimeout(previousTimer);
  const timer = window.setTimeout(() => pendingReaderUrlUpdates.delete(after), 2000);
  pendingReaderUrlUpdates.set(after, timer);
}

/** ReaderLoader uses this to distinguish an internal mode/page change from a new deep link. */
export function consumeReaderUrlUpdate(location: string) {
  const timer = pendingReaderUrlUpdates.get(location);
  if (!timer) return false;
  window.clearTimeout(timer);
  pendingReaderUrlUpdates.delete(location);
  return true;
}
