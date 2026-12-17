import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import {
  Amiri,
  Amiri_Quran,
  Newsreader,
  Plus_Jakarta_Sans,
  Scheherazade_New,
} from "next/font/google";
import "./globals.css";
import { getPreferences } from "@/lib/queries";
import { DEFAULT_PREFERENCES } from "@/lib/types";
import { TilawahProvider } from "@/components/TilawahProvider";
import { GlobalAudioProvider } from "@/components/GlobalAudioProvider";
import { AppShell } from "@/components/AppShell";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jakarta",
  display: "swap",
});

const newsreader = Newsreader({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
  variable: "--font-newsreader",
  display: "swap",
});

const amiri = Amiri({
  subsets: ["arabic", "latin"],
  weight: ["400", "700"],
  variable: "--font-amiri",
  display: "swap",
});

const amiriQuran = Amiri_Quran({
  subsets: ["arabic"],
  weight: ["400"],
  variable: "--font-amiri-quran",
  display: "swap",
});

const scheherazade = Scheherazade_New({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-scheherazade",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Tilawah (تلاوة) — Full Quran, Reciters & Hifz Companion",
    template: "%s · Tilawah",
  },
  description:
    "Read all 114 Surahs with clarity. Listen to full Surah recitations from 12 reciters. Memorize with Echo Pause & recite in your Salah. Zero ads, offline-first.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: "/images/icon-192.png",
    apple: "/images/icon-512.png",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Tilawah",
  },
};

export const viewport: Viewport = {
  themeColor: "#165B48",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  let initialPrefs = DEFAULT_PREFERENCES;
  try {
    initialPrefs = await getPreferences();
  } catch {
    // Fallback cleanly before DB bootstrap
  }

  return (
    <html
      lang="en"
      data-theme={initialPrefs.theme}
      suppressHydrationWarning
      className={`${jakarta.variable} ${newsreader.variable} ${amiri.variable} ${amiriQuran.variable} ${scheherazade.variable}`}
    >
      <body className="min-h-screen antialiased selection:bg-accent-soft selection:text-accent">
        <TilawahProvider initialPreferences={initialPrefs}>
          <GlobalAudioProvider>
            <AppShell>{children}</AppShell>
          </GlobalAudioProvider>
        </TilawahProvider>
      </body>
    </html>
  );
}
