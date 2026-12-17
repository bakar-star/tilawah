import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight, BookOpen } from "lucide-react";
import { getPublicThreadBySlug } from "@/lib/queries";
import { BrandMark } from "@/components/BrandMark";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const thread = await getPublicThreadBySlug(slug);
  if (!thread) return { title: "Shared Thread Not Found" };
  return {
    title: `${thread.title} (Shared Thread)`,
    description: thread.description || "A curated Quranic verse thread on Tilawah.",
  };
}

export default async function SharedThreadPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const thread = await getPublicThreadBySlug(slug);
  if (!thread) notFound();

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <header className="no-print border-b border-line bg-surface/80 backdrop-blur-md">
        <div className="max-w-3xl mx-auto px-5 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <BrandMark className="w-8 h-8" />
            <span className="font-serif text-lg font-semibold">Tilawah</span>
            <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-wash text-ink-muted border border-line">
              Read-only thread
            </span>
          </Link>
          <Link
            href="/reader"
            className="inline-flex items-center gap-1.5 text-xs font-semibold px-3.5 py-1.5 rounded-full bg-accent text-accent-ink hover:bg-accent-hover transition-colors"
          >
            <BookOpen className="w-3.5 h-3.5" />
            Open Reader
          </Link>
        </div>
      </header>

      <article className="max-w-3xl mx-auto px-5 py-10 sm:py-14 space-y-8">
        <div className="space-y-3 text-center border-b border-line pb-8">
          <span className="inline-block text-[11px] font-semibold uppercase tracking-[0.16em] text-gold bg-gold-soft border border-gold-line/60 px-3 py-1 rounded-full">
            {thread.tag} · {thread.items.length} Verses
          </span>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-ink tracking-tight">
            {thread.title}
          </h1>
          {thread.description && (
            <p className="text-sm sm:text-base text-ink-soft max-w-xl mx-auto leading-relaxed">
              {thread.description}
            </p>
          )}
        </div>

        <ol className="space-y-6">
          {thread.items.map((item, idx) => (
            <li
              key={item.id}
              className="rounded-3xl card-calm p-6 sm:p-7 space-y-4"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="w-7 h-7 rounded-full bg-accent-soft text-accent text-xs font-bold flex items-center justify-center">
                    {idx + 1}
                  </span>
                  <span className="text-xs font-semibold text-ink">
                    {item.verse?.surahName ?? "Surah"} · {item.verseKey}
                  </span>
                </div>
                <Link
                  href={`/reader?surah=${item.verseKey.split(":")[0]}&verse=${item.verseKey}`}
                  className="no-print inline-flex items-center gap-1 text-xs text-ink-muted hover:text-accent"
                >
                  Read in context <ArrowUpRight className="w-3 h-3" />
                </Link>
              </div>

              {item.verse && (
                <>
                  <p
                    dir="rtl"
                    className="arabic-uthmani text-2xl sm:text-3xl text-ink text-right"
                  >
                    {item.verse.textUthmani}
                  </p>
                  <p className="font-serif text-base sm:text-lg text-ink-soft leading-relaxed">
                    {item.verse.translationEn}
                  </p>
                </>
              )}

              {item.note && (
                <div className="rounded-2xl bg-gold-soft/45 border-l-2 border-gold px-4 py-3 text-sm text-ink-soft leading-relaxed">
                  {item.note}
                </div>
              )}
            </li>
          ))}
        </ol>

        <footer className="text-center pt-6 border-t border-line text-xs text-ink-muted space-y-1">
          <p className="font-serif text-sm text-ink-soft">
            Shared via Tilawah (تلاوة)
          </p>
          <p>Read with clarity. Memorize with confidence. Recite in your Salah.</p>
        </footer>
      </article>
    </div>
  );
}
