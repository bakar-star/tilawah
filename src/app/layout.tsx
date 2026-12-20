import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { StaticBoot } from "@/components/StaticBoot";

const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
const siteOrigin = process.env.NEXT_PUBLIC_SITE_URL || "https://tilawahh.web.app";
const title = "Tilawah (تلاوة) — Quran Reader & Hifz Companion";
const description = "Read the Quran with clarity, listen to recitations, and build a mindful memorization practice with Tilawah.";
const socialImage = `${basePath}/images/social-preview.jpg`;

export const metadata: Metadata = {
  metadataBase: new URL(siteOrigin),
  applicationName: "Tilawah",
  title: { default: title, template: "%s · Tilawah" },
  description,
  keywords: ["Quran", "Quran reader", "Tilawah", "Hifz", "Quran memorization", "recitation"],
  manifest: `${basePath}/manifest.webmanifest`,
  icons: { icon: `${basePath}/images/icon-192.png`, apple: `${basePath}/images/icon-512.png` },
  openGraph: {
    type: "website",
    siteName: "Tilawah",
    title,
    description,
    images: [{ url: socialImage, width: 1424, height: 752, alt: "Tilawah — Read with clarity. Memorize with confidence." }],
  },
  twitter: { card: "summary_large_image", title, description, images: [socialImage] },
  robots: { index: true, follow: true },
  appleWebApp: { capable: true, statusBarStyle: "default", title: "Tilawah" },
};

export const viewport: Viewport = { themeColor: "#165B48", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-theme="daylight" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: `try{var t=localStorage.getItem("tilawah:theme");if(["daylight","paper","sepia","navy","emerald","oled"].indexOf(t)>-1)document.documentElement.setAttribute("data-theme",t);var l=localStorage.getItem("tilawah:lang");if(l==="ar"||l==="ur"||l==="ha"||l==="en"){document.documentElement.lang=l;document.documentElement.dir=(l==="ar"||l==="ur")?"rtl":"ltr"}}catch(e){}` }} />
      </head>
      <body className="min-h-dvh antialiased selection:bg-accent-soft selection:text-accent">
        <StaticBoot>{children}</StaticBoot>
      </body>
    </html>
  );
}
