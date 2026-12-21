import { localDateKey } from "./local-date";

/**
 * Records that you read today so the reading calendar and streak have something to show.
 * Each verse (Study) or page (Mushaf) counts once per day per open session, and writes are batched.
 */
const seen = new Set<string>();
let pending = { versesRead: 0, pagesRead: 0 };
let timer: ReturnType<typeof setTimeout> | undefined;

async function flush() {
  timer = undefined;
  const body = pending;
  pending = { versesRead: 0, pagesRead: 0 };
  if (!body.versesRead && !body.pagesRead) return;
  try {
    await fetch("/api/history", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    window.dispatchEvent(new Event("tilawah:history"));
  } catch {
    pending.versesRead += body.versesRead;
    pending.pagesRead += body.pagesRead;
  }
}

export function noteReading(entry: { mode: "study" | "mushaf"; verseKey: string; page: number }) {
  if (typeof window === "undefined") return;
  const id = `${localDateKey()}:${entry.mode === "mushaf" ? `p${entry.page}` : `v${entry.verseKey}`}`;
  if (seen.has(id)) return;
  seen.add(id);
  if (entry.mode === "mushaf") pending.pagesRead += 1;
  else pending.versesRead += 1;
  if (!timer) timer = setTimeout(() => void flush(), 2500);
}
