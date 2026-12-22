import type { RecitationSessionDTO } from "../types";

const MODES = ["follow", "hidden", "test"];
const STRICT = ["gentle", "standard", "strict"];
const KINDS = ["wrong", "omitted", "added", "skipped"];
const int = (v: unknown, min: number, max: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : null);

/** Validates and trims a session record before it is stored (also keeps the synced document small). */
export function sanitizeRecitation(input: unknown): RecitationSessionDTO | null {
  const b = input as Record<string, unknown> | null;
  if (!b || typeof b !== "object") return null;
  const surah = int(b.surah, 1, 114), from = int(b.fromAyah, 1, 286), to = int(b.toAyah, 1, 286);
  if (surah === null || from === null || to === null || to < from) return null;
  if (typeof b.mode !== "string" || !MODES.includes(b.mode)) return null;
  const mistakes = (Array.isArray(b.mistakes) ? b.mistakes : []).slice(0, 60).flatMap((m) => {
    const x = m as Record<string, unknown>;
    const ayah = int(x?.ayah, 1, 286), word = int(x?.word, 1, 400);
    if (ayah === null || word === null || typeof x.kind !== "string" || !KINDS.includes(x.kind)) return [];
    return [{ ayah, word, kind: x.kind as RecitationSessionDTO["mistakes"][number]["kind"], ...(typeof x.expected === "string" ? { expected: x.expected.slice(0, 40) } : {}) }];
  });
  const acc = typeof b.accuracy === "number" && Number.isFinite(b.accuracy) ? Math.min(1, Math.max(0, b.accuracy)) : null;
  return {
    id: typeof b.id === "string" && b.id ? b.id.slice(0, 64) : `r_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    surah, fromAyah: from, toAyah: to,
    mode: b.mode as RecitationSessionDTO["mode"],
    strictness: (typeof b.strictness === "string" && STRICT.includes(b.strictness) ? b.strictness : "standard") as RecitationSessionDTO["strictness"],
    startedAt: typeof b.startedAt === "string" ? b.startedAt.slice(0, 40) : new Date().toISOString(),
    durationSec: int(b.durationSec, 0, 86400) ?? 0,
    totalWords: int(b.totalWords, 0, 100000) ?? 0,
    recognizedWords: int(b.recognizedWords, 0, 100000) ?? 0,
    mistakeCount: int(b.mistakeCount, 0, 100000) ?? 0,
    completedAyahs: int(b.completedAyahs, 0, 286) ?? 0,
    accuracy: acc,
    mistakes,
  };
}
