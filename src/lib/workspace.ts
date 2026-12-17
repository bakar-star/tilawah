import { cookies, headers } from "next/headers";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  bookmarks,
  hifzRanges,
  salahSlots,
  threadItems,
  threads,
  userPreferences,
  vocabItems,
  wirds,
} from "@/db/schema";
import {
  SEED_BOOKMARKS,
  SEED_HIFZ_RANGES,
  SEED_SALAH_SLOTS,
  SEED_THREADS,
  SEED_VOCAB,
  SEED_WIRDS,
} from "@/db/seed-data/extras";

export const WS_COOKIE = "tilawah_ws";
export const FALLBACK_WORKSPACE = "default";

const initializedWorkspaces = new Set<string>();

export async function getWorkspaceId(): Promise<string> {
  try {
    const h = await headers();
    const fromHeader = h.get("x-tilawah-ws");
    if (fromHeader && /^[a-zA-Z0-9_-]{8,64}$/.test(fromHeader)) {
      return fromHeader;
    }
    const store = await cookies();
    const val = store.get(WS_COOKIE)?.value;
    if (val && /^[a-zA-Z0-9_-]{8,64}$/.test(val)) {
      return val;
    }
  } catch {
    // Fallback outside request scope
  }
  return FALLBACK_WORKSPACE;
}

/**
 * Ensures a brand-new anonymous browser workspace starts with a helpful,
 * calm starter setup (preferences, Salah rotation, gentle wirds, sample roots & threads)
 * without ever sharing or overwriting another user's rows.
 */
export async function ensureWorkspace(workspaceId: string): Promise<void> {
  if (initializedWorkspaces.has(workspaceId)) return;

  const [pref] = await db
    .select({ workspaceId: userPreferences.workspaceId })
    .from(userPreferences)
    .where(eq(userPreferences.workspaceId, workspaceId));

  if (pref) {
    initializedWorkspaces.add(workspaceId);
    return;
  }

  // Create isolated workspace rows idempotently
  await db
    .insert(userPreferences)
    .values({
      workspaceId,
      theme: "daylight",
      script: "uthmani",
      readingMode: "study",
      arabicScale: 1.0,
      translationScale: 1.0,
      showTranslation: true,
      showTransliteration: false,
      tajweedHotspots: true,
      tajweedMode: "hotspots",
      reciter: "Alafasy_128kbps",
      echoPauseMultiplier: 1.0,
      lastReadSurahId: 67,
      lastReadVerseKey: "67:1",
      lastReadPage: 562,
      lastReadScrollY: 0,
    })
    .onConflictDoNothing();

  const [{ count: sc }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(salahSlots)
    .where(eq(salahSlots.workspaceId, workspaceId));
  if (sc === 0) {
    await db
      .insert(salahSlots)
      .values(SEED_SALAH_SLOTS.map((s) => ({ ...s, workspaceId })))
      .onConflictDoNothing();
  }

  const [{ count: wc }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(wirds)
    .where(eq(wirds.workspaceId, workspaceId));
  if (wc === 0) {
    await db.insert(wirds).values(SEED_WIRDS.map((w) => ({ ...w, workspaceId })));
  }

  const [{ count: hc }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(hifzRanges)
    .where(eq(hifzRanges.workspaceId, workspaceId));
  if (hc === 0) {
    await db
      .insert(hifzRanges)
      .values(SEED_HIFZ_RANGES.map((r) => ({ ...r, workspaceId })));
  }

  const [{ count: vc }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(vocabItems)
    .where(eq(vocabItems.workspaceId, workspaceId));
  if (vc === 0) {
    await db
      .insert(vocabItems)
      .values(SEED_VOCAB.map((v) => ({ ...v, workspaceId })))
      .onConflictDoNothing();
  }

  const [{ count: bc }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(bookmarks)
    .where(eq(bookmarks.workspaceId, workspaceId));
  if (bc === 0) {
    await db
      .insert(bookmarks)
      .values(SEED_BOOKMARKS.map((b) => ({ ...b, workspaceId })))
      .onConflictDoNothing();
  }

  const [{ count: tc }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(threads)
    .where(eq(threads.workspaceId, workspaceId));
  if (tc === 0) {
    const suffix =
      workspaceId === FALLBACK_WORKSPACE ? "" : `-${workspaceId.slice(-6)}`;
    for (const t of SEED_THREADS) {
      const [inserted] = await db
        .insert(threads)
        .values({
          workspaceId,
          title: t.title,
          description: t.description,
          shareSlug: `${t.shareSlug}${suffix}`,
          isPublic: t.isPublic,
          tag: t.tag,
        })
        .onConflictDoNothing()
        .returning();
      if (inserted && t.items.length > 0) {
        await db.insert(threadItems).values(
          t.items.map((item, idx) => ({
            threadId: inserted.id,
            verseKey: item.verseKey,
            note: item.note,
            sortOrder: idx,
          }))
        );
      }
    }
  }

  initializedWorkspaces.add(workspaceId);
}
