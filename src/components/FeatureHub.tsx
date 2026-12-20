import Link from "next/link";
import type { LucideIcon } from "lucide-react";

export interface FeatureHubItem {
  href: string;
  title: string;
  description: string;
  icon: LucideIcon;
  eyebrow?: string;
}

/** A small, shared landing pattern for the top-level spaces. */
export function FeatureHub({
  eyebrow,
  title,
  description,
  items,
}: {
  eyebrow: string;
  title: string;
  description: string;
  items: FeatureHubItem[];
}) {
  return (
    <div className="mx-auto max-w-6xl space-y-7 px-4 pb-8 pt-6 sm:px-6 sm:pt-10">
      <header className="max-w-2xl">
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-ink sm:text-4xl">{title}</h1>
        <p className="mt-2 text-sm leading-6 text-ink-muted">{description}</p>
      </header>

      <nav aria-label={`${title} sections`} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {items.map(({ href, title: itemTitle, description: itemDescription, icon: Icon, eyebrow: itemEyebrow }) => (
          <Link
            key={href}
            href={href}
            className="group rounded-3xl border border-line bg-surface p-5 shadow-[0_8px_24px_-22px_rgba(20,40,30,.35)] transition hover:-translate-y-0.5 hover:border-accent/40 hover:bg-surface-elevated focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <span className="flex items-start justify-between gap-4">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-accent-soft text-accent">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <span aria-hidden="true" className="text-lg text-ink-muted transition group-hover:translate-x-1 group-hover:text-accent">↗</span>
            </span>
            <span className="mt-5 block">
              {itemEyebrow && <span className="text-[10px] font-bold uppercase tracking-[.15em] text-gold">{itemEyebrow}</span>}
              <span className="mt-1 block font-serif text-xl font-semibold text-ink">{itemTitle}</span>
              <span className="mt-1.5 block text-sm leading-5 text-ink-muted">{itemDescription}</span>
            </span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
