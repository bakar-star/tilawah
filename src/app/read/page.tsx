import type { Metadata } from "next";
import { BookOpen, Bookmark, Download, Headphones, Sprout } from "lucide-react";
import { FeatureHub } from "@/components/FeatureHub";

export const metadata: Metadata = { title: "Read" };

export default function ReadPage() {
  return (
    <FeatureHub
      eyebrow="Read · listen · study"
      title="Read"
      description="Move between the Mushaf, recitation and your saved study materials without losing your place."
      items={[
        { href: "/reader", title: "Quran reader", description: "Read by surah, juz or page, with study tools alongside the text.", icon: BookOpen, eyebrow: "Pick up where you left off" },
        { href: "/listen", title: "Listen", description: "Choose a reciter, queue surahs and listen with verse follow-along.", icon: Headphones },
        { href: "/library", title: "Library", description: "Your bookmarks, vocabulary, study threads and reading history.", icon: Bookmark },
        { href: "/library?tab=offline", title: "Offline downloads", description: "Keep selected surahs available when you are offline.", icon: Download, eyebrow: "Sub-section" },
        { href: "/roots", title: "Roots Explorer", description: "Explore Quranic roots, vocabulary and related verses.", icon: Sprout, eyebrow: "Sub-section" },
      ]}
    />
  );
}
