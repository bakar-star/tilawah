import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { readingLog } from "@/db/schema";
import { getReadingLog, resolveWs } from "@/lib/queries";

export const dynamic = "force-dynamic";

const postSchema = z.object({
  versesRead: z.number().int().min(0).max(500).default(0),
  pagesRead: z.number().int().min(0).max(100).default(0),
  minutesRead: z.number().int().min(0).max(240).default(0),
});

export async function GET() {
  try {
    const log = await getReadingLog();
    return NextResponse.json({ log });
  } catch (err) {
    console.error("GET /api/history error:", err);
    return NextResponse.json({ error: "Failed to load history" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const ws = await resolveWs();
    const body = await req.json();
    const parsed = postSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid log" }, { status: 400 });
    }
    const today = new Date().toISOString().slice(0, 10);
    const { versesRead, pagesRead, minutesRead } = parsed.data;
    await db
      .insert(readingLog)
      .values({ workspaceId: ws, date: today, versesRead, pagesRead, minutesRead })
      .onConflictDoUpdate({
        target: [readingLog.workspaceId, readingLog.date],
        set: {
          versesRead: sql`${readingLog.versesRead} + ${versesRead}`,
          pagesRead: sql`${readingLog.pagesRead} + ${pagesRead}`,
          minutesRead: sql`${readingLog.minutesRead} + ${minutesRead}`,
        },
      });
    const log = await getReadingLog(ws);
    return NextResponse.json({ log });
  } catch (err) {
    console.error("POST /api/history error:", err);
    return NextResponse.json({ error: "Failed to log reading" }, { status: 500 });
  }
}
