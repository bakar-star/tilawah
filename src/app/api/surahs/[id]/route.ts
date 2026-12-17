import { NextResponse } from "next/server";
import { getSurahWithVerses } from "@/lib/queries";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const surahId = Number(id);
    if (!Number.isInteger(surahId) || surahId < 1 || surahId > 114) {
      return NextResponse.json({ error: "Invalid surah number" }, { status: 400 });
    }
    const data = await getSurahWithVerses(surahId);
    if (!data) {
      return NextResponse.json({ error: "Surah not found" }, { status: 404 });
    }
    return NextResponse.json(data);
  } catch (err) {
    console.error("GET /api/surahs/[id] error:", err);
    return NextResponse.json({ error: "Failed to load surah" }, { status: 500 });
  }
}
