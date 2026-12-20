import Link from "next/link";
import { BookOpen, Compass, Sun, UserRound, Users, type LucideIcon } from "lucide-react";

const SPACES: Array<{
  href: string;
  title: string;
  icon: LucideIcon;
  links: Array<{ href: string; label: string }>;
}> = [
  { href: "/read", title: "Read", icon: BookOpen, links: [
    { href: "/reader", label: "Reader" }, { href: "/listen", label: "Listen" }, { href: "/library", label: "Library" }, { href: "/roots", label: "Roots" },
  ] },
  { href: "/memorise", title: "Memorise", icon: Compass, links: [
    { href: "/hifz", label: "Hifz" }, { href: "/practice", label: "Practice" }, { href: "/hifz?tab=khatam", label: "Khatam" },
  ] },
  { href: "/daily", title: "Daily", icon: Sun, links: [
    { href: "/adhkar", label: "Hisnul Muslim" }, { href: "/calendar", label: "Calendar" }, { href: "/daily#wirds", label: "Wirds" },
  ] },
  { href: "/circles", title: "Community", icon: Users, links: [
    { href: "/circles", label: "Circles" }, { href: "/circles/join", label: "Join a circle" },
  ] },
  { href: "/account", title: "Profile", icon: UserRound, links: [
    { href: "/account", label: "Your space" },
  ] },
];

export function HomeQuickLinks() {
  return (
    <section aria-labelledby="home-spaces-title" className="space-y-3">
      <div className="flex items-end justify-between gap-3">
        <div><p className="eyebrow">One tap away</p><h2 id="home-spaces-title" className="mt-1 font-serif text-xl font-semibold text-ink">Your spaces</h2></div>
        <p className="hidden text-xs text-ink-muted sm:block">Choose a section or go straight to a tool.</p>
      </div>
      <nav aria-label="Home shortcuts" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {SPACES.map(({ href, title, icon: Icon, links }) => (
          <section key={title} className="rounded-2xl border border-line bg-surface p-4">
            <div className="flex items-center justify-between gap-3">
              <Link href={href} className="inline-flex min-h-10 items-center gap-2.5 font-serif text-lg font-semibold text-ink hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-accent-soft text-accent"><Icon className="h-4 w-4" aria-hidden="true" /></span>{title}
              </Link>
              <Link href={href} className="text-[11px] font-semibold text-ink-muted hover:text-accent">All {title.toLowerCase()} →</Link>
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {links.map((link) => <Link key={link.href} href={link.href} className="rounded-full border border-line bg-canvas px-2.5 py-1.5 text-[11px] font-medium text-ink-soft transition hover:border-accent/40 hover:text-accent">{link.label}</Link>)}
            </div>
          </section>
        ))}
      </nav>
    </section>
  );
}
