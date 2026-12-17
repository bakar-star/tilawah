import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { userPreferences } from "@/db/schema";
import { getPreferences, resolveWs } from "@/lib/queries";

export const dynamic = "force-dynamic";

const patchSchema = z.object({
  theme: z.enum(["daylight", "sepia", "oled"]).optional(),
  script: z.enum(["uthmani", "indopak"]).optional(),
  qiraat: z.enum(["hafs", "warsh"]).optional(),
  readingMode: z.enum(["study", "mushaf"]).optional(),
  arabicScale: z.number().min(0.75).max(1.75).optional(),
  translationScale: z.number().min(0.8).max(1.5).optional(),
  showTranslation: z.boolean().optional(),
  translationEdition: z.string().min(2).max(40).optional(),
  secondTranslationEdition: z.string().max(40).optional(),
  showTransliteration: z.boolean().optional(),
  showWbw: z.boolean().optional(),
  tajweedHotspots: z.boolean().optional(),
  tajweedMode: z.enum(["off", "hotspots", "full"]).optional(),
  rtlPages: z.boolean().optional(),
  spreadMode: z.boolean().optional(),
  fitPageMode: z.boolean().optional(),
  reciter: z.string().min(2).max(60).optional(),
  echoPauseMultiplier: z.number().min(0).max(2).optional(),
  lastReadSurahId: z.number().int().min(1).max(114).optional(),
  lastReadVerseKey: z.string().regex(/^\d{1,3}:\d{1,3}$/).optional(),
  lastReadPage: z.number().int().min(1).max(604).optional(),
  lastReadScrollY: z.number().int().min(0).max(200000).optional(),
  ribbonPage: z.number().int().min(1).max(604).optional(),
  ribbonVerseKey: z.string().regex(/^\d{1,3}:\d{1,3}$/).optional(),
  prayerCity: z.string().max(80).optional(),
  prayerCountry: z.string().max(80).optional(),
  prayerMethod: z.number().int().min(0).max(16).optional(),
  remindersJson: z
    .object({
      dailyWird: z.boolean(),
      nightlyMulk: z.boolean(),
      fridayKahf: z.boolean(),
      time: z.string().regex(/^\d{2}:\d{2}$/),
    })
    .optional(),
});

export async function GET() {
  try {
    const preferences = await getPreferences();
    return NextResponse.json({ preferences });
  } catch (err) {
    console.error("GET /api/preferences error:", err);
    return NextResponse.json({ error: "Failed to load preferences" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const ws = await resolveWs();
    const body = await req.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid preferences", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const updates: Partial<typeof userPreferences.$inferInsert> = { ...parsed.data };
    if (parsed.data.tajweedMode !== undefined) {
      updates.tajweedHotspots = parsed.data.tajweedMode !== "off";
    } else if (parsed.data.tajweedHotspots !== undefined) {
      updates.tajweedMode = parsed.data.tajweedHotspots ? "hotspots" : "off";
    }
    if (
      parsed.data.lastReadVerseKey !== undefined ||
      parsed.data.lastReadSurahId !== undefined ||
      parsed.data.lastReadPage !== undefined
    ) {
      updates.lastReadAt = new Date();
    }

    await db
      .insert(userPreferences)
      .values({ workspaceId: ws, ...updates })
      .onConflictDoUpdate({
        target: userPreferences.workspaceId,
        set: updates,
      });

    const preferences = await getPreferences(ws);
    return NextResponse.json({ preferences });
  } catch (err) {
    console.error("PATCH /api/preferences error:", err);
    return NextResponse.json({ error: "Failed to save preferences" }, { status: 500 });
  }
}
