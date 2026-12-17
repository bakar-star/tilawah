import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { verses } from "@/db/schema";

export const dynamic = "force-dynamic";

function cleanTafsirText(raw: string, maxLen?: number): string {
  const cleaned = raw
    .replace(/<[^>]+>/g, " ")
    .replace(/\r/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  if (!maxLen || cleaned.length <= maxLen) return cleaned;
  const cut = cleaned.slice(0, maxLen);
  const lastDot = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("\n"));
  return (lastDot > maxLen * 0.6 ? cut.slice(0, lastDot + 1) : cut).trim() + " …";
}

async function fetchSpa5k(
  slug: string,
  surah: number,
  ayah: number
): Promise<string> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(
      `https://cdn.jsdelivr.net/gh/spa5k/tafsir_api@main/tafsir/${slug}/${surah}/${ayah}.json`,
      { signal: controller.signal }
    );
    clearTimeout(timer);
    if (!res.ok) return "";
    const data = (await res.json()) as { text?: string };
    return data.text ? cleanTafsirText(data.text) : "";
  } catch {
    return "";
  }
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ verseKey: string }> }
) {
  try {
    const { verseKey } = await context.params;
    const wantFull = req.nextUrl.searchParams.get("full") === "1";
    if (!/^\d{1,3}:\d{1,3}$/.test(verseKey)) {
      return NextResponse.json({ error: "Invalid verse key" }, { status: 400 });
    }

    const [row] = await db
      .select({
        verseKey: verses.verseKey,
        tafsirIbnKathir: verses.tafsirIbnKathir,
        tafsirJalalayn: verses.tafsirJalalayn,
        tafsirAsSadi: verses.tafsirAsSadi,
        tafsirThirdSource: verses.tafsirThirdSource,
      })
      .from(verses)
      .where(eq(verses.verseKey, verseKey));

    if (!row) {
      return NextResponse.json({ error: "Verse not found" }, { status: 404 });
    }

    let ibnKathir = row.tafsirIbnKathir;
    let jalalayn = row.tafsirJalalayn;
    let asSadi = row.tafsirAsSadi;
    const thirdLabel = row.tafsirThirdSource || "Tazkirul Quran";

    const needsIkRefetch =
      !ibnKathir || (wantFull && ibnKathir.endsWith(" …"));

    if (needsIkRefetch || !jalalayn || !asSadi) {
      const [s, a] = verseKey.split(":").map(Number);
      const [fetchedIk, fetchedJl, fetchedTz] = await Promise.all([
        needsIkRefetch ? fetchSpa5k("en-tafisr-ibn-kathir", s, a) : Promise.resolve(ibnKathir),
        !jalalayn ? fetchSpa5k("en-al-jalalayn", s, a) : Promise.resolve(jalalayn),
        !asSadi ? fetchSpa5k("en-tazkirul-quran", s, a) : Promise.resolve(asSadi),
      ]);

      ibnKathir = fetchedIk || ibnKathir;
      jalalayn = fetchedJl || jalalayn;
      asSadi = fetchedTz || asSadi;

      // Save full untruncated text in Postgres so "Read full" works offline too!
      if (ibnKathir || jalalayn || asSadi) {
        await db
          .update(verses)
          .set({
            tafsirIbnKathir: ibnKathir,
            tafsirJalalayn: jalalayn,
            tafsirAsSadi: asSadi,
          })
          .where(eq(verses.verseKey, verseKey));
      }
    }

    const truncated = !wantFull && ibnKathir.length > 1800;
    return NextResponse.json({
      verseKey,
      ibnKathir: truncated
        ? cleanTafsirText(ibnKathir, 1800)
        : ibnKathir || "Commentary unavailable offline. Connect briefly to cache Ibn Kathir.",
      ibnKathirTruncated: truncated || ibnKathir.endsWith(" …"),
      jalalayn:
        jalalayn || "Commentary unavailable offline. Connect briefly to cache Al-Jalalayn.",
      asSadi:
        asSadi || "Commentary unavailable offline. Connect briefly to cache it.",
      thirdLabel,
    });
  } catch (err) {
    console.error("GET /api/tafsir/[verseKey] error:", err);
    return NextResponse.json({ error: "Failed to load tafsir" }, { status: 500 });
  }
}
