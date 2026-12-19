/** Merging data saved on this device as a guest into an account's workspace. */

export const MERGE_KEYS = ["hifz", "vocab", "threads", "bookmarks", "notes", "mistakes", "khatam", "history", "custom-mut"] as const;
export type MergeKey = typeof MERGE_KEYS[number];
/** Field names used by the /api/backup import. */
export const BACKUP_FIELD: Record<MergeKey, string> = { hifz: "hifzRanges", vocab: "vocab", threads: "threads", bookmarks: "bookmarks", notes: "notes", mistakes: "mistakes", khatam: "khatam", history: "history", "custom-mut": "customMutashabihat" };
export const GUEST_PREFIX = "tilawah-gh-v1:guest:";

type Row = Record<string, unknown>;
const isRow = (v: unknown): v is Row => typeof v === "object" && v !== null && !Array.isArray(v);
const identity = (key: MergeKey, row: unknown): string => {
  if (isRow(row)) {
    if ((key === "bookmarks" || key === "notes") && typeof row.verseKey === "string") return `v:${row.verseKey}`;
    if (row.id !== undefined) return `id:${String(row.id)}`;
  }
  return `j:${JSON.stringify(row)}`;
};

/** The account's own entries always win; the guest's are added when they aren't already there. */
export function mergeValue(key: MergeKey, guest: unknown, account: unknown): { value: unknown; added: number } {
  if (key === "khatam") return account == null && isRow(guest) ? { value: guest, added: 1 } : { value: account ?? null, added: 0 };
  const g = Array.isArray(guest) ? guest : [];
  const a = Array.isArray(account) ? account : [];
  if (key === "history") {
    const by = new Map<string, Row>();
    for (const e of a) if (isRow(e) && typeof e.date === "string") by.set(e.date, e);
    let added = 0;
    for (const e of g) {
      if (!isRow(e) || typeof e.date !== "string") continue;
      const cur = by.get(e.date);
      if (!cur) { by.set(e.date, e); added++; continue; }
      const next: Row = { ...cur };
      let grew = false;
      for (const f of ["versesRead", "pagesRead", "minutesRead"]) {
        const x = Number(cur[f] ?? 0), y = Number(e[f] ?? 0);
        if (y > x) { next[f] = y; grew = true; }
      }
      if (grew) { by.set(e.date, next); added++; }
    }
    return { value: [...by.values()].sort((x, y) => String(y.date).localeCompare(String(x.date))).slice(0, 400), added };
  }
  const seen = new Set(a.map((r) => identity(key, r)));
  const extra = g.filter((r) => { const id = identity(key, r); if (seen.has(id)) return false; seen.add(id); return true; });
  return { value: [...a, ...extra], added: extra.length };
}

export interface MergePlan { changes: Array<{ key: MergeKey; added: number; value: unknown }>; total: number }

/** What would change if the guest data were merged in. Empty when the guest has nothing the account lacks. */
export function planGuestMerge(read: (scope: "guest" | "account", key: MergeKey) => string | null): MergePlan {
  const parse = (s: string | null) => { try { return s ? JSON.parse(s) as unknown : null; } catch { return null; } };
  const changes: MergePlan["changes"] = [];
  for (const key of MERGE_KEYS) {
    const guest = parse(read("guest", key));
    if (guest == null) continue;
    const { value, added } = mergeValue(key, guest, parse(read("account", key)));
    if (added > 0) changes.push({ key, added, value });
  }
  return { changes, total: changes.reduce((n, c) => n + c.added, 0) };
}

export const MERGE_LABEL: Record<MergeKey, string> = { hifz: "Hifz ranges", vocab: "Saved words", threads: "Study threads", bookmarks: "Bookmarks", notes: "Notes", mistakes: "Flagged words", khatam: "Khatam plan", history: "Reading days", "custom-mut": "Custom look-alike verses" };
