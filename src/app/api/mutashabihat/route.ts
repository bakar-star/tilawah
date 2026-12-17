import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { mutashabihat, verses } from "@/db/schema";
import { getAllMutashabihat, resolveWs } from "@/lib/queries";

export const dynamic = "force-dynamic";

const createSchema = z.object({
  sourceVerseKey: z.string().regex(/^\d{1,3}:\d{1,3}$/),
  targetVerseKey: z.string().regex(/^\d{1,3}:\d{1,3}$/),
  similarityLabel: z.string().min(1).max(40).default("Personal Pair"),
  sourceHighlight: z.string().max(300).optional().default(""),
  targetHighlight: z.string().max(300).optional().default(""),
  sourceHighlightEn: z.string().max(240).optional().default(""),
  targetHighlightEn: z.string().max(240).optional().default(""),
  contextNote: z.string().max(600).optional().default(""),
  memoryCue: z.string().max(300).optional().default(""),
});

export async function GET(req: NextRequest) {
  try {
    const verseKey = req.nextUrl.searchParams.get("verseKey");
    const label = req.nextUrl.searchParams.get("label");
    let items = await getAllMutashabihat();
    if (verseKey) {
      items = items.filter(
        (m) => m.sourceVerseKey === verseKey || m.targetVerseKey === verseKey
      );
    }
    if (label && label !== "All") {
      items = items.filter((m) => m.similarityLabel === label);
    }
    return NextResponse.json({ items });
  } catch (err) {
    console.error("GET /api/mutashabihat error:", err);
    return NextResponse.json({ error: "Failed to load mutashabihat" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const ws = await resolveWs();
    const body = await req.json();
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid verse pair" }, { status: 400 });
    }
    const d = parsed.data;
    const [src] = await db.select().from(verses).where(eq(verses.verseKey, d.sourceVerseKey));
    const [tgt] = await db.select().from(verses).where(eq(verses.verseKey, d.targetVerseKey));
    if (!src || !tgt) {
      return NextResponse.json({ error: "One or both verse keys not found" }, { status: 404 });
    }
    await db
      .insert(mutashabihat)
      .values({
        workspaceId: ws,
        sourceVerseKey: d.sourceVerseKey,
        targetVerseKey: d.targetVerseKey,
        similarityLabel: d.similarityLabel,
        sourceHighlight: d.sourceHighlight || src.textUthmani.slice(0, 120),
        targetHighlight: d.targetHighlight || tgt.textUthmani.slice(0, 120),
        sourceHighlightEn: d.sourceHighlightEn || src.translationEn.slice(0, 100),
        targetHighlightEn: d.targetHighlightEn || tgt.translationEn.slice(0, 100),
        contextNote: d.contextNote || "Saved to your personal Mutashabihat guard.",
        memoryCue: d.memoryCue || "Compare the differing words side by side.",
      })
      .onConflictDoNothing();
    const items = await getAllMutashabihat(ws);
    return NextResponse.json({ items }, { status: 201 });
  } catch (err) {
    console.error("POST /api/mutashabihat error:", err);
    return NextResponse.json({ error: "Failed to save custom pair" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const ws = await resolveWs();
    const id = Number(req.nextUrl.searchParams.get("id"));
    if (!Number.isInteger(id)) {
      return NextResponse.json({ error: "Invalid id" }, { status: 400 });
    }
    await db
      .delete(mutashabihat)
      .where(and(eq(mutashabihat.id, id), eq(mutashabihat.workspaceId, ws)));
    const items = await getAllMutashabihat(ws);
    return NextResponse.json({ items });
  } catch (err) {
    console.error("DELETE /api/mutashabihat error:", err);
    return NextResponse.json({ error: "Failed to delete pair" }, { status: 500 });
  }
}
