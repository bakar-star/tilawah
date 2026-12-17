import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { salahSlots } from "@/db/schema";
import { getSalahSlots, resolveWs } from "@/lib/queries";

export const dynamic = "force-dynamic";

const prayerEnum = z.enum([
  "fajr",
  "dhuhr",
  "asr",
  "maghrib",
  "isha",
  "sunnah",
  "witr",
  "tahajjud",
]);

const upsertSchema = z.object({
  prayer: prayerEnum,
  rakah: z.number().int().min(1).max(2),
  label: z.string().min(1).max(80),
  surahId: z.number().int().min(1).max(114),
  startVerseKey: z.string().regex(/^\d{1,3}:\d{1,3}$/),
  endVerseKey: z.string().regex(/^\d{1,3}:\d{1,3}$/),
  transitionCue: z.string().max(400).optional().default(""),
  recitedToday: z.boolean().optional(),
});

const patchSchema = z.object({
  id: z.number().int().optional(),
  resetAll: z.boolean().optional(),
  recitedToday: z.boolean().optional(),
  label: z.string().min(1).max(80).optional(),
  surahId: z.number().int().min(1).max(114).optional(),
  startVerseKey: z.string().regex(/^\d{1,3}:\d{1,3}$/).optional(),
  endVerseKey: z.string().regex(/^\d{1,3}:\d{1,3}$/).optional(),
  transitionCue: z.string().max(400).optional(),
});

export async function GET() {
  try {
    const slots = await getSalahSlots();
    return NextResponse.json({ slots });
  } catch (err) {
    console.error("GET /api/salah error:", err);
    return NextResponse.json({ error: "Failed to load Salah plan" }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const ws = await resolveWs();
    const today = new Date().toISOString().slice(0, 10);
    const body = await req.json();
    const parsed = upsertSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid Salah slot", details: parsed.error.flatten() },
        { status: 400 }
      );
    }
    const d = parsed.data;
    await db
      .insert(salahSlots)
      .values({
        workspaceId: ws,
        prayer: d.prayer,
        rakah: d.rakah,
        label: d.label,
        surahId: d.surahId,
        startVerseKey: d.startVerseKey,
        endVerseKey: d.endVerseKey,
        transitionCue: d.transitionCue,
        recitedToday: d.recitedToday ?? false,
        recitedDate: d.recitedToday ? today : "",
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [salahSlots.workspaceId, salahSlots.prayer, salahSlots.rakah],
        set: {
          label: d.label,
          surahId: d.surahId,
          startVerseKey: d.startVerseKey,
          endVerseKey: d.endVerseKey,
          transitionCue: d.transitionCue,
          ...(d.recitedToday !== undefined
            ? { recitedToday: d.recitedToday, recitedDate: d.recitedToday ? today : "" }
            : {}),
          updatedAt: new Date(),
        },
      });
    const slots = await getSalahSlots(ws);
    return NextResponse.json({ slots });
  } catch (err) {
    console.error("PUT /api/salah error:", err);
    return NextResponse.json({ error: "Failed to save Salah slot" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const ws = await resolveWs();
    const today = new Date().toISOString().slice(0, 10);
    const body = await req.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid update" }, { status: 400 });
    }
    if (parsed.data.resetAll) {
      await db
        .update(salahSlots)
        .set({ recitedToday: false, recitedDate: today, updatedAt: new Date() })
        .where(eq(salahSlots.workspaceId, ws));
    } else if (parsed.data.id) {
      const { id, resetAll: _r, ...rest } = parsed.data;
      void _r;
      await db
        .update(salahSlots)
        .set({
          ...rest,
          ...(rest.recitedToday !== undefined
            ? { recitedDate: rest.recitedToday ? today : "" }
            : {}),
          updatedAt: new Date(),
        })
        .where(and(eq(salahSlots.id, id), eq(salahSlots.workspaceId, ws)));
    } else {
      return NextResponse.json({ error: "Missing slot id" }, { status: 400 });
    }
    const slots = await getSalahSlots(ws);
    return NextResponse.json({ slots });
  } catch (err) {
    console.error("PATCH /api/salah error:", err);
    return NextResponse.json({ error: "Failed to update Salah slot" }, { status: 500 });
  }
}
