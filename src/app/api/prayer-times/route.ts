import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const city = (req.nextUrl.searchParams.get("city") ?? "").trim();
    const country = (req.nextUrl.searchParams.get("country") ?? "").trim();
    const method = Number(req.nextUrl.searchParams.get("method") ?? 2);
    if (!city || !country) {
      return NextResponse.json({ error: "City and country required" }, { status: 400 });
    }
    const url = `https://api.aladhan.com/v1/timingsByCity?city=${encodeURIComponent(
      city
    )}&country=${encodeURIComponent(country)}&method=${method}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) {
      return NextResponse.json({ error: "Could not reach prayer times service" }, { status: 502 });
    }
    const data = (await res.json()) as {
      data?: {
        timings?: Record<string, string>;
        date?: { readable?: string; hijri?: { date?: string; month?: { en?: string }; year?: string; day?: string } };
      };
    };
    const t = data.data?.timings ?? {};
    const hijri = data.data?.date?.hijri;
    return NextResponse.json({
      city,
      country,
      readableDate: data.data?.date?.readable ?? "",
      hijriDate: hijri ? `${hijri.day} ${hijri.month?.en ?? ""} ${hijri.year} AH` : "",
      timings: {
        fajr: t.Fajr ?? "",
        sunrise: t.Sunrise ?? "",
        dhuhr: t.Dhuhr ?? "",
        asr: t.Asr ?? "",
        maghrib: t.Maghrib ?? "",
        isha: t.Isha ?? "",
      },
    });
  } catch (err) {
    console.error("GET /api/prayer-times error:", err);
    return NextResponse.json({ error: "Prayer times unavailable" }, { status: 502 });
  }
}
