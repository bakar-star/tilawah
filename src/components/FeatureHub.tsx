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
            className="group flex items-center gap-4 rounded-3xl border border-line bg-surface p-4 shadow-[0_8px_24px_-22px_rgba(20,40,30,.35)] transition hover:border-accent/40 hover:bg-surface-elevated focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:block sm:p-5 sm:hover:-translate-y-0.5"
          >
            <span className="flex shrink-0 sm:items-start sm:justify-between sm:gap-4">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-accent-soft text-accent">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <span aria-hidden="true" className="hidden text-lg text-ink-muted transition group-hover:translate-x-1 group-hover:text-accent sm:inline">↗</span>
            </span>
            <span className="block min-w-0 flex-1 sm:mt-5">
              {itemEyebrow && <span className="text-[10px] font-bold uppercase tracking-[.15em] text-gold">{itemEyebrow}</span>}
              <span className="block font-serif text-lg font-semibold leading-snug text-ink sm:mt-1 sm:text-xl">{itemTitle}</span>
              <span className="mt-0.5 block line-clamp-2 text-sm leading-5 text-ink-muted sm:mt-1.5 sm:line-clamp-none">{itemDescription}</span>
            </span>
            <span aria-hidden="true" className="shrink-0 text-xl text-ink-muted transition group-hover:text-accent sm:hidden">›</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
