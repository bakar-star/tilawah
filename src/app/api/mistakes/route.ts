import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { mistakeMarkers } from "@/db/schema";
import { getMistakeMarkers, resolveWs } from "@/lib/queries";

export const dynamic = "force-dynamic";

const postSchema = z.object({
  verseKey: z.string().regex(/^\d{1,3}:\d{1,3}$/),
  wordPosition: z.number().int().min(1).max(200),
  wordText: z.string().max(80).optional().default(""),
  severity: z.enum(["amber", "red"]).default("amber"),
  note: z.string().max(240).optional().default(""),
  toggle: z.boolean().optional().default(true),
});

export async function GET() {
  try {
    const markers = await getMistakeMarkers();
    return NextResponse.json({ markers });
  } catch (err) {
    console.error("GET /api/mistakes error:", err);
    return NextResponse.json({ error: "Failed to load markers" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const ws = await resolveWs();
    const body = await req.json();
    const parsed = postSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid marker" }, { status: 400 });
    }
    const { verseKey, wordPosition, wordText, severity, note, toggle } = parsed.data;
    const [existing] = await db
      .select()
      .from(mistakeMarkers)
      .where(
        and(
          eq(mistakeMarkers.workspaceId, ws),
          eq(mistakeMarkers.verseKey, verseKey),
          eq(mistakeMarkers.wordPosition, wordPosition)
        )
      );
    let flagged = true;
    if (existing && toggle && existing.severity === severity) {
      await db.delete(mistakeMarkers).where(eq(mistakeMarkers.id, existing.id));
      flagged = false;
    } else {
      await db
        .insert(mistakeMarkers)
        .values({ workspaceId: ws, verseKey, wordPosition, wordText, severity, note })
        .onConflictDoUpdate({
          target: [
            mistakeMarkers.workspaceId,
            mistakeMarkers.verseKey,
            mistakeMarkers.wordPosition,
          ],
          set: { severity, note },
        });
    }
    const markers = await getMistakeMarkers(ws);
    return NextResponse.json({ flagged, markers });
  } catch (err) {
    console.error("POST /api/mistakes error:", err);
    return NextResponse.json({ error: "Failed to save marker" }, { status: 500 });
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
      .delete(mistakeMarkers)
      .where(and(eq(mistakeMarkers.id, id), eq(mistakeMarkers.workspaceId, ws)));
    const markers = await getMistakeMarkers(ws);
    return NextResponse.json({ markers });
  } catch (err) {
    console.error("DELETE /api/mistakes error:", err);
    return NextResponse.json({ error: "Failed to delete marker" }, { status: 500 });
  }
}
