import { NextRequest, NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { vocabItems } from "@/db/schema";
import { getVocabItems, resolveWs } from "@/lib/queries";

export const dynamic = "force-dynamic";

const createSchema = z.object({
  rootArabic: z.string().min(1).max(30),
  rootLatin: z.string().max(30).optional().default(""),
  rootMeaning: z.string().min(1).max(200),
  rootFrequency: z.number().int().min(1).max(10000).default(1),
  sampleWordUthmani: z.string().min(1).max(80),
  sampleTranslit: z.string().max(80).optional().default(""),
  sampleMeaningEn: z.string().max(120).optional().default(""),
  sourceVerseKey: z.string().regex(/^\d{1,3}:\d{1,3}$/),
  notes: z.string().max(400).optional().default(""),
});

const patchSchema = z.object({
  id: z.number().int(),
  mastery: z.enum(["learning", "reviewing", "mastered"]).optional(),
  notes: z.string().max(400).optional(),
  incrementReview: z.boolean().optional(),
});

export async function GET() {
  try {
    const items = await getVocabItems();
    return NextResponse.json({ items });
  } catch (err) {
    console.error("GET /api/vocab error:", err);
    return NextResponse.json({ error: "Failed to load vocabulary" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const ws = await resolveWs();
    const body = await req.json();
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid vocabulary item" }, { status: 400 });
    }
    const d = parsed.data;
    await db
      .insert(vocabItems)
      .values({ workspaceId: ws, ...d })
      .onConflictDoUpdate({
        target: [vocabItems.workspaceId, vocabItems.rootArabic],
        set: {
          sampleWordUthmani: d.sampleWordUthmani,
          sampleTranslit: d.sampleTranslit,
          sampleMeaningEn: d.sampleMeaningEn,
          sourceVerseKey: d.sourceVerseKey,
        },
      });
    const items = await getVocabItems(ws);
    return NextResponse.json({ items }, { status: 201 });
  } catch (err) {
    console.error("POST /api/vocab error:", err);
    return NextResponse.json({ error: "Failed to save root word" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const ws = await resolveWs();
    const body = await req.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid update" }, { status: 400 });
    }
    const { id, incrementReview, ...rest } = parsed.data;
    await db
      .update(vocabItems)
      .set({
        ...rest,
        ...(incrementReview ? { reviewCount: sql`${vocabItems.reviewCount} + 1` } : {}),
      })
      .where(and(eq(vocabItems.id, id), eq(vocabItems.workspaceId, ws)));
    const items = await getVocabItems(ws);
    return NextResponse.json({ items });
  } catch (err) {
    console.error("PATCH /api/vocab error:", err);
    return NextResponse.json({ error: "Failed to update vocabulary" }, { status: 500 });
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
      .delete(vocabItems)
      .where(and(eq(vocabItems.id, id), eq(vocabItems.workspaceId, ws)));
    const items = await getVocabItems(ws);
    return NextResponse.json({ items });
  } catch (err) {
    console.error("DELETE /api/vocab error:", err);
    return NextResponse.json({ error: "Failed to delete vocabulary" }, { status: 500 });
  }
}
