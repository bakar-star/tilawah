import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { wirds } from "@/db/schema";
import { getWirds, resolveWs } from "@/lib/queries";

export const dynamic = "force-dynamic";

const createSchema = z.object({
  title: z.string().min(1).max(100),
  schedule: z.enum(["daily", "nightly", "friday"]).default("daily"),
  targetCount: z.number().int().min(1).max(300).default(10),
  unit: z.string().min(1).max(24).default("verses"),
  linkedSurahId: z.number().int().min(1).max(114).nullable().optional(),
  linkedVerseKey: z.string().nullable().optional(),
});

const patchSchema = z.object({
  id: z.number().int(),
  currentCount: z.number().int().min(0).max(500).optional(),
  targetCount: z.number().int().min(1).max(300).optional(),
  title: z.string().min(1).max(100).optional(),
  isActive: z.boolean().optional(),
});

export async function GET() {
  try {
    const items = await getWirds();
    return NextResponse.json({ wirds: items });
  } catch (err) {
    console.error("GET /api/wirds error:", err);
    return NextResponse.json({ error: "Failed to load wirds" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const ws = await resolveWs();
    const body = await req.json();
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid wird" }, { status: 400 });
    }
    await db.insert(wirds).values({
      workspaceId: ws,
      ...parsed.data,
      currentCount: 0,
      periodKey: new Date().toISOString().slice(0, 10),
    });
    const items = await getWirds(ws);
    return NextResponse.json({ wirds: items }, { status: 201 });
  } catch (err) {
    console.error("POST /api/wirds error:", err);
    return NextResponse.json({ error: "Failed to create wird" }, { status: 500 });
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
    const { id, ...rest } = parsed.data;
    const [existing] = await db
      .select()
      .from(wirds)
      .where(and(eq(wirds.id, id), eq(wirds.workspaceId, ws)));
    if (!existing) {
      return NextResponse.json({ error: "Wird not found" }, { status: 404 });
    }
    const nextTarget = rest.targetCount ?? existing.targetCount;
    const nextCurrent =
      rest.currentCount !== undefined
        ? Math.min(nextTarget, Math.max(0, rest.currentCount))
        : existing.currentCount;
    const today = new Date().toISOString().slice(0, 10);

    await db
      .update(wirds)
      .set({
        ...rest,
        currentCount: nextCurrent,
        lastCompletedDate:
          nextCurrent >= nextTarget ? today : existing.lastCompletedDate,
      })
      .where(and(eq(wirds.id, id), eq(wirds.workspaceId, ws)));

    const items = await getWirds(ws);
    return NextResponse.json({ wirds: items });
  } catch (err) {
    console.error("PATCH /api/wirds error:", err);
    return NextResponse.json({ error: "Failed to update wird" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const ws = await resolveWs();
    const id = Number(req.nextUrl.searchParams.get("id"));
    if (!Number.isInteger(id)) {
      return NextResponse.json({ error: "Invalid id" }, { status: 400 });
    }
    await db.delete(wirds).where(and(eq(wirds.id, id), eq(wirds.workspaceId, ws)));
    const items = await getWirds(ws);
    return NextResponse.json({ wirds: items });
  } catch (err) {
    console.error("DELETE /api/wirds error:", err);
    return NextResponse.json({ error: "Failed to delete wird" }, { status: 500 });
  }
}
