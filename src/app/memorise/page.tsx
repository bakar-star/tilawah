import type { Metadata } from "next";
import { CalendarDays, Compass, GitCompare, Repeat, Target } from "lucide-react";
import { FeatureHub } from "@/components/FeatureHub";

export const metadata: Metadata = { title: "Memorise" };

export default function MemorisePage() {
  return (
    <FeatureHub
      eyebrow="Memorise · practise · complete"
      title="Memorise"
      description="Build a steady hifz routine, review what is due, and keep a gentle pace toward completion."
      items={[
        { href: "/hifz", title: "Hifz & Salah", description: "Save ranges, practise with a looper and carry memorisation into prayer.", icon: Compass },
        { href: "/hifz?tab=ranges", title: "Today’s revision", description: "Review due passages with a short, calm queue.", icon: Repeat, eyebrow: "Sub-section" },
        { href: "/practice", title: "Practice", description: "Work through weak spots, mistakes and similar verses.", icon: Target },
        { href: "/hifz?tab=khatam", title: "Khatam plan", description: "Set a reading target that adjusts gently as your days change.", icon: CalendarDays, eyebrow: "Sub-section" },
        { href: "/hifz?tab=mutashabihat", title: "Similar verses", description: "Compare related ayat and create personal memory cues.", icon: GitCompare, eyebrow: "Sub-section" },
      ]}
    />
  );
}
