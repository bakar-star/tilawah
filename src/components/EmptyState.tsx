import type { ComponentType, ReactNode } from "react";
import Link from "next/link";
import { EmptyArt, type EmptyArtKind } from "./EmptyArt";

/** A friendly empty state: icon, plain-language title, one clear next step. */
export function EmptyState({
  icon: Icon,
  art,
  title,
  description,
  actionHref,
  actionLabel,
  children,
}: {
  icon: ComponentType<{ className?: string }>;
  art?: EmptyArtKind;
  title: string;
  description: string;
  actionHref?: string;
  actionLabel?: string;
  children?: ReactNode;
}) {
  return (
    <div className="empty-state" role="status">
      {art ? <EmptyArt kind={art} /> : <span className="empty-state__icon" aria-hidden="true"><Icon className="w-6 h-6" /></span>}
      <h3 className="font-serif text-lg font-semibold text-ink">{title}</h3>
      <p className="max-w-sm text-sm leading-relaxed text-ink-muted">{description}</p>
      {actionHref && actionLabel && (
        <Link href={actionHref} className="mt-1 inline-flex min-h-11 items-center rounded-full bg-accent px-5 text-sm font-semibold text-accent-ink hover:bg-accent-hover transition-colors">
          {actionLabel}
        </Link>
      )}
      {children}
    </div>
  );
}
