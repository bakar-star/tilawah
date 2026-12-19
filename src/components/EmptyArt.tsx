/** Small brand-style illustrations for empty states (the logo's star plus a subject glyph). */
export type EmptyArtKind = "bookmark" | "threads" | "search" | "star";

export function EmptyArt({ kind = "star" }: { kind?: EmptyArtKind }) {
  const star = (
    <g stroke="var(--gold-primary)" strokeWidth="1.4" fill="none" opacity=".9">
      <rect x="22" y="22" width="52" height="52" />
      <rect x="22" y="22" width="52" height="52" transform="rotate(45 48 48)" />
    </g>
  );
  const glyph = {
    bookmark: <path d="M38 36h20v28l-10-7-10 7z" />,
    threads: <path d="M36 40h24M36 48h24M36 56h14" />,
    search: <><circle cx="45" cy="45" r="9" /><path d="m52 52 9 9" /></>,
    star: <circle cx="48" cy="48" r="3" />,
  }[kind];
  return (
    <svg viewBox="0 0 96 96" width="96" height="96" aria-hidden="true" className="empty-art">
      <circle cx="48" cy="48" r="44" fill="var(--accent-soft)" />
      {star}
      <g stroke="var(--accent-primary)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" fill="none">{glyph}</g>
    </svg>
  );
}
