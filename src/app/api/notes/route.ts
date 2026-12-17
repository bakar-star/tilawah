import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { userNotes } from "@/db/schema";
import { getUserNotes, resolveWs } from "@/lib/queries";

export const dynamic = "force-dynamic";

const upsertSchema = z.object({
  verseKey: z.string().regex(/^\d{1,3}:\d{1,3}$/),
  note: z.string().max(2000),
});

export async function GET() {
  try {
    const notes = await getUserNotes();
    return NextResponse.json({ notes });
  } catch (err) {
    console.error("GET /api/notes error:", err);
    return NextResponse.json({ error: "Failed to load notes" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const ws = await resolveWs();
    const body = await req.json();
    const parsed = upsertSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid note" }, { status: 400 });
    }
    const { verseKey, note } = parsed.data;
    if (!note.trim()) {
      await db
        .delete(userNotes)
        .where(and(eq(userNotes.workspaceId, ws), eq(userNotes.verseKey, verseKey)));
    } else {
      await db
        .insert(userNotes)
        .values({ workspaceId: ws, verseKey, note: note.trim(), updatedAt: new Date() })
        .onConflictDoUpdate({
          target: [userNotes.workspaceId, userNotes.verseKey],
          set: { note: note.trim(), updatedAt: new Date() },
        });
    }
    const notes = await getUserNotes(ws);
    return NextResponse.json({ notes });
  } catch (err) {
    console.error("POST /api/notes error:", err);
    return NextResponse.json({ error: "Failed to save note" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const ws = await resolveWs();
    const vk = req.nextUrl.searchParams.get("verseKey");
    if (!vk) return NextResponse.json({ error: "Missing verseKey" }, { status: 400 });
    await db
      .delete(userNotes)
      .where(and(eq(userNotes.workspaceId, ws), eq(userNotes.verseKey, vk)));
    const notes = await getUserNotes(ws);
    return NextResponse.json({ notes });
  } catch (err) {
    console.error("DELETE /api/notes error:", err);
    return NextResponse.json({ error: "Failed to delete note" }, { status: 500 });
  }
}
