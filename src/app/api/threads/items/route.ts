import { NextRequest, NextResponse } from "next/server";
import { and, asc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { threadItems, threads, verses } from "@/db/schema";
import { getAllThreads, resolveWs } from "@/lib/queries";

export const dynamic = "force-dynamic";

const addItemSchema = z.object({
  threadId: z.number().int(),
  verseKey: z.string().regex(/^\d{1,3}:\d{1,3}$/),
  note: z.string().max(1000).optional().default(""),
});

const patchItemSchema = z.object({
  id: z.number().int(),
  note: z.string().max(1000).optional(),
  move: z.enum(["up", "down"]).optional(),
});

export async function POST(req: Request) {
  try {
    const ws = await resolveWs();
    const body = await req.json();
    const parsed = addItemSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid verse item" }, { status: 400 });
    }
    const { threadId, verseKey, note } = parsed.data;
    const [thread] = await db
      .select()
      .from(threads)
      .where(and(eq(threads.id, threadId), eq(threads.workspaceId, ws)));
    if (!thread) return NextResponse.json({ error: "Thread not found" }, { status: 404 });

    const [verse] = await db
      .select({ verseKey: verses.verseKey })
      .from(verses)
      .where(eq(verses.verseKey, verseKey));
    if (!verse) {
      return NextResponse.json({ error: `Verse ${verseKey} not found.` }, { status: 404 });
    }

    const [{ maxOrder }] = await db
      .select({ maxOrder: sql<number>`coalesce(max(${threadItems.sortOrder}), -1)::int` })
      .from(threadItems)
      .where(eq(threadItems.threadId, threadId));

    await db.insert(threadItems).values({
      threadId,
      verseKey,
      note: note.trim(),
      sortOrder: maxOrder + 1,
    });
    await db.update(threads).set({ updatedAt: new Date() }).where(eq(threads.id, threadId));

    const all = await getAllThreads(ws);
    return NextResponse.json({ threads: all }, { status: 201 });
  } catch (err) {
    console.error("POST /api/threads/items error:", err);
    return NextResponse.json({ error: "Failed to add verse to thread" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const ws = await resolveWs();
    const body = await req.json();
    const parsed = patchItemSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid update" }, { status: 400 });
    }
    const { id, note, move } = parsed.data;
    const [existing] = await db
      .select()
      .from(threadItems)
      .where(eq(threadItems.id, id));
    if (!existing) return NextResponse.json({ error: "Item not found" }, { status: 404 });

    if (note !== undefined) {
      await db.update(threadItems).set({ note }).where(eq(threadItems.id, id));
    }

    // Reorder verses up/down cleanly inside thread (Fix #26)
    if (move) {
      const siblings = await db
        .select()
        .from(threadItems)
        .where(eq(threadItems.threadId, existing.threadId))
        .orderBy(asc(threadItems.sortOrder), asc(threadItems.id));
      const idx = siblings.findIndex((s) => s.id === id);
      const swapIdx = move === "up" ? idx - 1 : idx + 1;
      if (idx >= 0 && swapIdx >= 0 && swapIdx < siblings.length) {
        const tmp = siblings[idx];
        siblings[idx] = siblings[swapIdx];
        siblings[swapIdx] = tmp;
        for (let i = 0; i < siblings.length; i++) {
          await db
            .update(threadItems)
            .set({ sortOrder: i })
            .where(eq(threadItems.id, siblings[i].id));
        }
      }
    }

    await db
      .update(threads)
      .set({ updatedAt: new Date() })
      .where(and(eq(threads.id, existing.threadId), eq(threads.workspaceId, ws)));
    const all = await getAllThreads(ws);
    return NextResponse.json({ threads: all });
  } catch (err) {
    console.error("PATCH /api/threads/items error:", err);
    return NextResponse.json({ error: "Failed to update item" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const ws = await resolveWs();
    const id = Number(req.nextUrl.searchParams.get("id"));
    if (!Number.isInteger(id)) {
      return NextResponse.json({ error: "Invalid id" }, { status: 400 });
    }
    await db.delete(threadItems).where(eq(threadItems.id, id));
    const all = await getAllThreads(ws);
    return NextResponse.json({ threads: all });
  } catch (err) {
    console.error("DELETE /api/threads/items error:", err);
    return NextResponse.json({ error: "Failed to remove verse" }, { status: 500 });
  }
}
