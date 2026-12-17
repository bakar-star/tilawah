import { NextRequest, NextResponse } from "next/server";
import { getRootsList } from "@/lib/queries";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const q = req.nextUrl.searchParams.get("q") ?? "";
    const limit = Math.min(100, Math.max(12, Number(req.nextUrl.searchParams.get("limit") ?? 48)));
    const offset = Math.max(0, Number(req.nextUrl.searchParams.get("offset") ?? 0));
    const data = await getRootsList(q, limit, offset);
    return NextResponse.json(data);
  } catch (err) {
    console.error("GET /api/roots error:", err);
    return NextResponse.json({ error: "Failed to load roots" }, { status: 500 });
  }
}
