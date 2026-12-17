import { NextResponse } from "next/server";
import { getPageWithVerses } from "@/lib/queries";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  context: { params: Promise<{ page: string }> }
) {
  try {
    const { page } = await context.params;
    const pageNum = Number(page);
    if (!Number.isInteger(pageNum) || pageNum < 1 || pageNum > 604) {
      return NextResponse.json({ error: "Invalid page number" }, { status: 400 });
    }
    const data = await getPageWithVerses(pageNum);
    if (!data) {
      return NextResponse.json({ error: "Page not found" }, { status: 404 });
    }
    return NextResponse.json(data);
  } catch (err) {
    console.error("GET /api/pages/[page] error:", err);
    return NextResponse.json({ error: "Failed to load page" }, { status: 500 });
  }
}
