import { NextRequest, NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { hifzRanges } from "@/db/schema";
import { getHifzRanges, resolveWs } from "@/lib/queries";

export const dynamic = "force-dynamic";

const createSchema = z.object({
  title: z.string().min(1).max(100),
  surahId: z.number().int().min(1).max(114),
  startVerseKey: z.string().regex(/^\d{1,3}:\d{1,3}$/),
  endVerseKey: z.string().regex(/^\d{1,3}:\d{1,3}$/),
  verseRepeat: z.number().int().min(1).max(10).default(3),
  blockRepeat: z.number().int().min(1).max(10).default(3),
  echoMultiplier: z.number().min(0).max(2).default(1),
  confidence: z.enum(["new", "building", "solid"]).default("new"),
  srsStage: z.enum(["sabaq", "sabqi", "manzil"]).optional(),
});

const patchSchema = z.object({
  id: z.number().int(),
  title: z.string().min(1).max(100).optional(),
  verseRepeat: z.number().int().min(1).max(10).optional(),
  blockRepeat: z.number().int().min(1).max(10).optional(),
  echoMultiplier: z.number().min(0).max(2).optional(),
  confidence: z.enum(["new", "building", "solid"]).optional(),
  srsStage: z.enum(["sabaq", "sabqi", "manzil"]).optional(),
  incrementSession: z.boolean().optional(),
  // SM-2 quality rating: 1 = Hard/Again, 3 = Good, 5 = Easy
  reviewQuality: z.number().int().min(1).max(5).optional(),
});

function addDaysIso(days: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + Math.max(1, Math.round(days)));
  return d.toISOString().slice(0, 10);
}

export async function GET() {
  try {
    const ranges = await getHifzRanges();
    return NextResponse.json({ ranges });
  } catch (err) {
    console.error("GET /api/hifz-ranges error:", err);
    return NextResponse.json({ error: "Failed to load Hifz ranges" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const ws = await resolveWs();
    const body = await req.json();
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid Hifz range", details: parsed.error.flatten() },
        { status: 400 }
      );
    }
    const [created] = await db
      .insert(hifzRanges)
      .values({
        workspaceId: ws,
        ...parsed.data,
        nextReviewDate: new Date().toISOString().slice(0, 10),
      })
      .returning();
    const ranges = await getHifzRanges(ws);
    return NextResponse.json({ id: created.id, ranges }, { status: 201 });
  } catch (err) {
    console.error("POST /api/hifz-ranges error:", err);
    return NextResponse.json({ error: "Failed to create Hifz range" }, { status: 500 });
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
    const { id, incrementSession, reviewQuality, ...rest } = parsed.data;
    const updates: Record<string, unknown> = { ...rest };

    if (reviewQuality !== undefined) {
      const [existing] = await db
        .select()
        .from(hifzRanges)
        .where(and(eq(hifzRanges.id, id), eq(hifzRanges.workspaceId, ws)));
      if (existing) {
        const ef = Math.max(
          1.3,
          existing.easeFactor + (0.1 - (5 - reviewQuality) * (0.08 + (5 - reviewQuality) * 0.02))
        );
        const interval =
          reviewQuality < 3
            ? 1
            : existing.intervalDays <= 1
            ? reviewQuality === 5
              ? 4
              : 2
            : Math.round(existing.intervalDays * ef);
        const srsStage =
          interval >= 14 ? "manzil" : interval >= 3 ? "sabqi" : "sabaq";
        const confidence =
          interval >= 14 ? "solid" : interval >= 3 ? "building" : "new";
        updates.easeFactor = Number(ef.toFixed(2));
        updates.intervalDays = interval;
        updates.nextReviewDate = addDaysIso(interval);
        updates.srsStage = srsStage;
        updates.confidence = confidence;
        updates.sessionsCompleted = sql`${hifzRanges.sessionsCompleted} + 1`;
        updates.lastPracticedAt = new Date();
      }
    } else if (incrementSession) {
      updates.sessionsCompleted = sql`${hifzRanges.sessionsCompleted} + 1`;
      updates.lastPracticedAt = new Date();
    }

    await db
      .update(hifzRanges)
      .set(updates)
      .where(and(eq(hifzRanges.id, id), eq(hifzRanges.workspaceId, ws)));
    const ranges = await getHifzRanges(ws);
    return NextResponse.json({ ranges });
  } catch (err) {
    console.error("PATCH /api/hifz-ranges error:", err);
    return NextResponse.json({ error: "Failed to update Hifz range" }, { status: 500 });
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
      .delete(hifzRanges)
      .where(and(eq(hifzRanges.id, id), eq(hifzRanges.workspaceId, ws)));
    const ranges = await getHifzRanges(ws);
    return NextResponse.json({ ranges });
  } catch (err) {
    console.error("DELETE /api/hifz-ranges error:", err);
    return NextResponse.json({ error: "Failed to delete Hifz range" }, { status: 500 });
  }
}
