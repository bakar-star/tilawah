import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { StaticBoot } from "@/components/StaticBoot";

export const metadata: Metadata = {
  title: { default: "Tilawah (تلاوة) — Full Quran, Reciters & Hifz Companion", template: "%s · Tilawah" },
  description: "Read all 114 Surahs with clarity. Listen to full Surah recitations from 18 reciters. Memorize with Echo Pause & recite in your Salah. Zero ads, offline-first.",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/images/icon-192.png", apple: "/images/icon-512.png" },
  appleWebApp: { capable: true, statusBarStyle: "default", title: "Tilawah" },
};

export const viewport: Viewport = { themeColor: "#165B48", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-theme="daylight" suppressHydrationWarning>
      <body className="min-h-screen antialiased selection:bg-accent-soft selection:text-accent">
        <StaticBoot>{children}</StaticBoot>
      </body>
    </html>
  );
}
