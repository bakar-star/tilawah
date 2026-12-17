import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { threadItems, threads, verses } from "@/db/schema";
import { slugify } from "@/lib/arabic";
import { getAllThreads, resolveWs } from "@/lib/queries";

export const dynamic = "force-dynamic";

const createThreadSchema = z.object({
  title: z.string().min(1).max(120),
  description: z.string().max(500).optional().default(""),
  tag: z.string().min(1).max(32).optional().default("Reflection"),
  isPublic: z.boolean().optional().default(true),
  initialVerseKey: z.string().regex(/^\d{1,3}:\d{1,3}$/).optional(),
  initialNote: z.string().max(800).optional().default(""),
});

const patchThreadSchema = z.object({
  id: z.number().int(),
  title: z.string().min(1).max(120).optional(),
  description: z.string().max(500).optional(),
  tag: z.string().min(1).max(32).optional(),
  isPublic: z.boolean().optional(),
});

export async function GET() {
  try {
    const items = await getAllThreads();
    return NextResponse.json({ threads: items });
  } catch (err) {
    console.error("GET /api/threads error:", err);
    return NextResponse.json({ error: "Failed to load threads" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const ws = await resolveWs();
    const body = await req.json();
    const parsed = createThreadSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid thread" }, { status: 400 });
    }
    const d = parsed.data;
    const [created] = await db
      .insert(threads)
      .values({
        workspaceId: ws,
        title: d.title.trim(),
        description: d.description.trim(),
        tag: d.tag.trim(),
        isPublic: d.isPublic,
        shareSlug: slugify(d.title),
      })
      .returning();

    if (d.initialVerseKey) {
      const [exists] = await db
        .select({ verseKey: verses.verseKey })
        .from(verses)
        .where(eq(verses.verseKey, d.initialVerseKey));
      if (exists) {
        await db.insert(threadItems).values({
          threadId: created.id,
          verseKey: d.initialVerseKey,
          note: d.initialNote.trim(),
          sortOrder: 0,
        });
      }
    }

    const all = await getAllThreads(ws);
    return NextResponse.json({ id: created.id, threads: all }, { status: 201 });
  } catch (err) {
    console.error("POST /api/threads error:", err);
    return NextResponse.json({ error: "Failed to create thread" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const ws = await resolveWs();
    const body = await req.json();
    const parsed = patchThreadSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid update" }, { status: 400 });
    }
    const { id, ...rest } = parsed.data;
    await db
      .update(threads)
      .set({ ...rest, updatedAt: new Date() })
      .where(and(eq(threads.id, id), eq(threads.workspaceId, ws)));
    const all = await getAllThreads(ws);
    return NextResponse.json({ threads: all });
  } catch (err) {
    console.error("PATCH /api/threads error:", err);
    return NextResponse.json({ error: "Failed to update thread" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const ws = await resolveWs();
    const id = Number(req.nextUrl.searchParams.get("id"));
    if (!Number.isInteger(id)) {
      return NextResponse.json({ error: "Invalid id" }, { status: 400 });
    }
    await db.delete(threads).where(and(eq(threads.id, id), eq(threads.workspaceId, ws)));
    const all = await getAllThreads(ws);
    return NextResponse.json({ threads: all });
  } catch (err) {
    console.error("DELETE /api/threads error:", err);
    return NextResponse.json({ error: "Failed to delete thread" }, { status: 500 });
  }
}
