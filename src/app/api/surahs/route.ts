import { NextResponse } from "next/server";
import { getAllSurahs, getAvailablePages } from "@/lib/queries";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [surahs, pages] = await Promise.all([
      getAllSurahs(),
      getAvailablePages(),
    ]);
    return NextResponse.json({ surahs, pages });
  } catch (err) {
    console.error("GET /api/surahs error:", err);
    return NextResponse.json({ error: "Failed to load surahs" }, { status: 500 });
  }
}
