import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import {
  bookmarks,
  hifzRanges,
  khatamPlans,
  mistakeMarkers,
  mutashabihat,
  salahSlots,
  threadItems,
  threads,
  userNotes,
  userPreferences,
  vocabItems,
  wirds,
} from "@/db/schema";
import {
  getAllMutashabihat,
  getAllThreads,
  getBookmarks,
  getHifzRanges,
  getKhatamPlan,
  getMistakeMarkers,
  getPreferences,
  getReadingLog,
  getSalahSlots,
  getUserNotes,
  getVocabItems,
  getWirds,
  resolveWs,
} from "@/lib/queries";
import { slugify } from "@/lib/arabic";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const ws = await resolveWs();
    const [
      preferences,
      salah,
      hifz,
      wirdList,
      vocab,
      threadList,
      bookmarkList,
      notes,
      mistakes,
      khatam,
      history,
      mutList,
    ] = await Promise.all([
      getPreferences(ws),
      getSalahSlots(ws),
      getHifzRanges(ws),
      getWirds(ws),
      getVocabItems(ws),
      getAllThreads(ws),
      getBookmarks(ws),
      getUserNotes(ws),
      getMistakeMarkers(ws),
      getKhatamPlan(ws),
      getReadingLog(ws),
      getAllMutashabihat(ws),
    ]);

    return NextResponse.json({
      exportedAt: new Date().toISOString(),
      version: 2,
      syncCode: ws,
      preferences,
      salah,
      hifzRanges: hifz,
      wirds: wirdList,
      vocab,
      threads: threadList,
      bookmarks: bookmarkList,
      notes,
      mistakes,
      khatam,
      history,
      customMutashabihat: mutList.filter((m) => m.workspaceId === ws),
    });
  } catch (err) {
    console.error("GET /api/backup error:", err);
    return NextResponse.json({ error: "Export failed" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const ws = await resolveWs();
    const data = (await req.json()) as Record<string, unknown>;

    // Optional sync-code restore: switch cookie to target workspace
    if (typeof data.syncCode === "string" && data.switchOnly === true) {
      const code = data.syncCode.trim();
      if (!/^[a-zA-Z0-9_-]{6,64}$/.test(code)) {
        return NextResponse.json({ error: "Invalid sync code" }, { status: 400 });
      }
      const res = NextResponse.json({ ok: true, syncCode: code });
      res.cookies.set("tilawah_ws", code, {
        path: "/",
        maxAge: 60 * 60 * 24 * 365 * 2,
        sameSite: "lax",
        httpOnly: false,
      });
      return res;
    }

    // Full JSON backup import (merges/upserts safely into current workspace)
    if (Array.isArray(data.bookmarks)) {
      for (const b of data.bookmarks as Array<{ verseKey: string; label?: string }>) {
        if (!/^\d{1,3}:\d{1,3}$/.test(b.verseKey)) continue;
        await db
          .insert(bookmarks)
          .values({ workspaceId: ws, verseKey: b.verseKey, label: b.label ?? "" })
          .onConflictDoNothing();
      }
    }
    if (Array.isArray(data.notes)) {
      for (const n of data.notes as Array<{ verseKey: string; note: string }>) {
        if (!/^\d{1,3}:\d{1,3}$/.test(n.verseKey) || !n.note) continue;
        await db
          .insert(userNotes)
          .values({ workspaceId: ws, verseKey: n.verseKey, note: n.note })
          .onConflictDoUpdate({
            target: [userNotes.workspaceId, userNotes.verseKey],
            set: { note: n.note, updatedAt: new Date() },
          });
      }
    }
    if (Array.isArray(data.vocab)) {
      for (const v of data.vocab as Array<{
        rootArabic: string; rootLatin?: string; rootMeaning: string; rootFrequency?: number;
        sampleWordUthmani: string; sampleTranslit?: string; sampleMeaningEn?: string;
        sourceVerseKey: string; mastery?: string; notes?: string;
      }>) {
        if (!v.rootArabic || !v.rootMeaning) continue;
        await db
          .insert(vocabItems)
          .values({
            workspaceId: ws,
            rootArabic: v.rootArabic,
            rootLatin: v.rootLatin ?? "",
            rootMeaning: v.rootMeaning,
            rootFrequency: v.rootFrequency ?? 1,
            sampleWordUthmani: v.sampleWordUthmani || v.rootArabic,
            sampleTranslit: v.sampleTranslit ?? "",
            sampleMeaningEn: v.sampleMeaningEn ?? "",
            sourceVerseKey: v.sourceVerseKey || "1:1",
            mastery: v.mastery ?? "learning",
            notes: v.notes ?? "",
          })
          .onConflictDoNothing();
      }
    }
    if (Array.isArray(data.salah)) {
      for (const s of data.salah as Array<{
        prayer: string; rakah: number; label: string; surahId: number;
        startVerseKey: string; endVerseKey: string; transitionCue?: string;
      }>) {
        await db
          .insert(salahSlots)
          .values({
            workspaceId: ws,
            prayer: s.prayer,
            rakah: s.rakah,
            label: s.label,
            surahId: s.surahId,
            startVerseKey: s.startVerseKey,
            endVerseKey: s.endVerseKey,
            transitionCue: s.transitionCue ?? "",
          })
          .onConflictDoUpdate({
            target: [salahSlots.workspaceId, salahSlots.prayer, salahSlots.rakah],
            set: {
              label: s.label,
              surahId: s.surahId,
              startVerseKey: s.startVerseKey,
              endVerseKey: s.endVerseKey,
              transitionCue: s.transitionCue ?? "",
            },
          });
      }
    }
    if (Array.isArray(data.threads)) {
      for (const t of data.threads as Array<{
        title: string; description?: string; tag?: string;
        items?: Array<{ verseKey: string; note?: string }>;
      }>) {
        if (!t.title) continue;
        const [ins] = await db
          .insert(threads)
          .values({
            workspaceId: ws,
            title: t.title,
            description: t.description ?? "",
            tag: t.tag ?? "Reflection",
            shareSlug: slugify(t.title),
            isPublic: false,
          })
          .returning();
        if (ins && Array.isArray(t.items)) {
          for (let i = 0; i < t.items.length; i++) {
            const it = t.items[i];
            if (!/^\d{1,3}:\d{1,3}$/.test(it.verseKey)) continue;
            await db.insert(threadItems).values({
              threadId: ins.id,
              verseKey: it.verseKey,
              note: it.note ?? "",
              sortOrder: i,
            });
          }
        }
      }
    }
    if (Array.isArray(data.hifzRanges)) {
      for (const r of data.hifzRanges as Array<{
        title: string; surahId: number; startVerseKey: string; endVerseKey: string;
        verseRepeat?: number; blockRepeat?: number; echoMultiplier?: number; confidence?: string;
      }>) {
        await db.insert(hifzRanges).values({
          workspaceId: ws,
          title: r.title,
          surahId: r.surahId,
          startVerseKey: r.startVerseKey,
          endVerseKey: r.endVerseKey,
          verseRepeat: r.verseRepeat ?? 3,
          blockRepeat: r.blockRepeat ?? 3,
          echoMultiplier: r.echoMultiplier ?? 1,
          confidence: r.confidence ?? "building",
        });
      }
    }
    if (Array.isArray(data.wirds)) {
      for (const w of data.wirds as Array<{
        title: string; schedule?: string; targetCount?: number; unit?: string;
      }>) {
        await db.insert(wirds).values({
          workspaceId: ws,
          title: w.title,
          schedule: w.schedule ?? "daily",
          targetCount: w.targetCount ?? 10,
          unit: w.unit ?? "verses",
        });
      }
    }
    if (Array.isArray(data.mistakes)) {
      for (const m of data.mistakes as Array<{
        verseKey: string; wordPosition: number; wordText?: string; severity?: string; note?: string;
      }>) {
        await db
          .insert(mistakeMarkers)
          .values({
            workspaceId: ws,
            verseKey: m.verseKey,
            wordPosition: m.wordPosition,
            wordText: m.wordText ?? "",
            severity: m.severity ?? "amber",
            note: m.note ?? "",
          })
          .onConflictDoNothing();
      }
    }
    if (data.khatam && typeof data.khatam === "object") {
      const k = data.khatam as {
        title?: string; targetDays?: number; startDate?: string; currentPage?: number; perPrayerMode?: boolean;
      };
      await db
        .insert(khatamPlans)
        .values({
          workspaceId: ws,
          title: k.title ?? "30-Day Khatam",
          targetDays: k.targetDays ?? 30,
          startDate: k.startDate ?? new Date().toISOString().slice(0, 10),
          currentPage: k.currentPage ?? 1,
          perPrayerMode: k.perPrayerMode ?? true,
        })
        .onConflictDoUpdate({
          target: khatamPlans.workspaceId,
          set: {
            title: k.title ?? "30-Day Khatam",
            targetDays: k.targetDays ?? 30,
            currentPage: k.currentPage ?? 1,
          },
        });
    }
    if (Array.isArray(data.customMutashabihat)) {
      for (const cm of data.customMutashabihat as Array<{
        sourceVerseKey: string; targetVerseKey: string; similarityLabel?: string;
        contextNote?: string; memoryCue?: string;
      }>) {
        await db
          .insert(mutashabihat)
          .values({
            workspaceId: ws,
            sourceVerseKey: cm.sourceVerseKey,
            targetVerseKey: cm.targetVerseKey,
            similarityLabel: cm.similarityLabel ?? "Personal Pair",
            sourceHighlight: cm.sourceVerseKey,
            targetHighlight: cm.targetVerseKey,
            sourceHighlightEn: "",
            targetHighlightEn: "",
            contextNote: cm.contextNote ?? "",
            memoryCue: cm.memoryCue ?? "",
          })
          .onConflictDoNothing();
      }
    }
    void userPreferences;
    void eq;

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("POST /api/backup error:", err);
    return NextResponse.json({ error: "Import failed" }, { status: 500 });
  }
}
