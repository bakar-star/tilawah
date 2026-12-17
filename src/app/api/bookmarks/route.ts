import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { bookmarks } from "@/db/schema";
import { getBookmarks, resolveWs } from "@/lib/queries";

export const dynamic = "force-dynamic";

const postSchema = z.object({
  verseKey: z.string().regex(/^\d{1,3}:\d{1,3}$/),
  label: z.string().max(160).optional().default(""),
  toggle: z.boolean().optional().default(true),
});

export async function GET() {
  try {
    const items = await getBookmarks();
    return NextResponse.json({ bookmarks: items });
  } catch (err) {
    console.error("GET /api/bookmarks error:", err);
    return NextResponse.json({ error: "Failed to load bookmarks" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const ws = await resolveWs();
    const body = await req.json();
    const parsed = postSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid bookmark" }, { status: 400 });
    }
    const { verseKey, label, toggle } = parsed.data;
    const [existing] = await db
      .select()
      .from(bookmarks)
      .where(and(eq(bookmarks.workspaceId, ws), eq(bookmarks.verseKey, verseKey)));

    let bookmarked = true;
    if (existing && toggle) {
      await db.delete(bookmarks).where(eq(bookmarks.id, existing.id));
      bookmarked = false;
    } else if (existing) {
      await db.update(bookmarks).set({ label }).where(eq(bookmarks.id, existing.id));
    } else {
      await db.insert(bookmarks).values({ workspaceId: ws, verseKey, label });
    }

    const items = await getBookmarks(ws);
    return NextResponse.json({ bookmarked, bookmarks: items });
  } catch (err) {
    console.error("POST /api/bookmarks error:", err);
    return NextResponse.json({ error: "Failed to update bookmark" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const ws = await resolveWs();
    const verseKey = req.nextUrl.searchParams.get("verseKey");
    if (!verseKey) {
      return NextResponse.json({ error: "Missing verseKey" }, { status: 400 });
    }
    await db
      .delete(bookmarks)
      .where(and(eq(bookmarks.workspaceId, ws), eq(bookmarks.verseKey, verseKey)));
    const items = await getBookmarks(ws);
    return NextResponse.json({ bookmarks: items });
  } catch (err) {
    console.error("DELETE /api/bookmarks error:", err);
    return NextResponse.json({ error: "Failed to delete bookmark" }, { status: 500 });
  }
}
