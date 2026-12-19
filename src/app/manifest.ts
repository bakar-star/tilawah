import type { MetadataRoute } from "next";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
  return {
    name: "Tilawah — Mindful Quran Recitation & Hifz",
    short_name: "Tilawah",
    description: "Read, listen, and memorise the Quran with Tilawah.",
    start_url: `${base}/`, scope: `${base}/`, display: "standalone",
    orientation: "portrait-primary", background_color: "#FBF9F4", theme_color: "#165B48",
    lang: "en", categories: ["books", "education", "lifestyle"],
    icons: [
      { src: `${base}/images/icon-192.png`, sizes: "192x192", type: "image/png", purpose: "any" },
      { src: `${base}/images/icon-512.png`, sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
