import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { offlinePacks } from "@/db/schema";
import { getOfflinePacks, resolveWs } from "@/lib/queries";

export const dynamic = "force-dynamic";

const postSchema = z.object({
  surahId: z.number().int().min(1).max(114),
  includeAudio: z.boolean().default(false),
  sizeKb: z.number().int().min(1).max(500000).default(24),
});

export async function GET() {
  try {
    const packs = await getOfflinePacks();
    return NextResponse.json({ packs });
  } catch (err) {
    console.error("GET /api/offline-packs error:", err);
    return NextResponse.json({ error: "Failed to load offline packs" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const ws = await resolveWs();
    const body = await req.json();
    const parsed = postSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid pack" }, { status: 400 });
    }
    const { surahId, includeAudio, sizeKb } = parsed.data;
    await db
      .insert(offlinePacks)
      .values({ workspaceId: ws, surahId, includeAudio, sizeKb, downloadedAt: new Date() })
      .onConflictDoUpdate({
        target: [offlinePacks.workspaceId, offlinePacks.surahId],
        set: { includeAudio, sizeKb, downloadedAt: new Date() },
      });
    const packs = await getOfflinePacks(ws);
    return NextResponse.json({ packs }, { status: 201 });
  } catch (err) {
    console.error("POST /api/offline-packs error:", err);
    return NextResponse.json({ error: "Failed to record pack" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const ws = await resolveWs();
    const surahId = Number(req.nextUrl.searchParams.get("surahId"));
    if (!Number.isInteger(surahId)) {
      return NextResponse.json({ error: "Invalid surahId" }, { status: 400 });
    }
    await db
      .delete(offlinePacks)
      .where(and(eq(offlinePacks.workspaceId, ws), eq(offlinePacks.surahId, surahId)));
    const packs = await getOfflinePacks(ws);
    return NextResponse.json({ packs });
  } catch (err) {
    console.error("DELETE /api/offline-packs error:", err);
    return NextResponse.json({ error: "Failed to remove pack" }, { status: 500 });
  }
}
