import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { khatamPlans } from "@/db/schema";
import { getKhatamPlan, resolveWs } from "@/lib/queries";

export const dynamic = "force-dynamic";

const putSchema = z.object({
  title: z.string().min(1).max(80).default("30-Day Khatam"),
  targetDays: z.number().int().min(3).max(365).default(30),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  currentPage: z.number().int().min(1).max(604).default(1),
  perPrayerMode: z.boolean().default(true),
  isActive: z.boolean().default(true),
});

export async function GET() {
  try {
    const plan = await getKhatamPlan();
    return NextResponse.json({ plan });
  } catch (err) {
    console.error("GET /api/khatam error:", err);
    return NextResponse.json({ error: "Failed to load khatam plan" }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const ws = await resolveWs();
    const body = await req.json();
    const parsed = putSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid khatam plan" }, { status: 400 });
    }
    const d = parsed.data;
    const startDate = d.startDate ?? new Date().toISOString().slice(0, 10);
    await db
      .insert(khatamPlans)
      .values({ workspaceId: ws, ...d, startDate, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: khatamPlans.workspaceId,
        set: { ...d, startDate, updatedAt: new Date() },
      });
    const plan = await getKhatamPlan(ws);
    return NextResponse.json({ plan });
  } catch (err) {
    console.error("PUT /api/khatam error:", err);
    return NextResponse.json({ error: "Failed to save khatam plan" }, { status: 500 });
  }
}

export async function DELETE() {
  try {
    const ws = await resolveWs();
    await db.delete(khatamPlans).where(eq(khatamPlans.workspaceId, ws));
    return NextResponse.json({ plan: null });
  } catch (err) {
    console.error("DELETE /api/khatam error:", err);
    return NextResponse.json({ error: "Failed to delete plan" }, { status: 500 });
  }
}
