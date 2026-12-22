import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export function SectionBackLink({ href, label, compact = false }: { href: string; label: string; compact?: boolean }) {
  return (
    <Link
      href={href}
      aria-label={`Back to ${label}`}
      title={`Back to ${label}`}
      className={`inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-full border border-line bg-surface text-xs font-semibold text-ink-muted transition hover:border-accent/45 hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${compact ? "w-10" : "w-fit px-3.5"}`}
    >
      <ArrowLeft className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
      {!compact && <span>Back to {label}</span>}
    </Link>
  );
}
