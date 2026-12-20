"use client";

import { useMemo, useState } from "react";
import { Eye, EyeOff, Plus, Search } from "lucide-react";
import type { MutashabihatDTO, ScriptMode } from "@/lib/types";
import { MutashabihatDiffCard } from "@/components/MutashabihatModal";

export function MutashabihatPanel({
  items,
  script,
  onAddCustom,
  onDeleteCustom,
}: {
  items: MutashabihatDTO[];
  script: ScriptMode;
  onAddCustom: () => void;
  onDeleteCustom: (id: number) => void;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All");
  const [quizMode, setQuizMode] = useState(false);
  const [revealedQuizIds, setRevealedQuizIds] = useState<Set<number>>(new Set());
  const labels = useMemo(() => ["All", ...Array.from(new Set(items.map((item) => item.similarityLabel)))], [items]);
  const filteredItems = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return items.filter((item) => {
      if (filter !== "All" && item.similarityLabel !== filter) return false;
      if (!normalized) return true;
      return item.sourceVerseKey.includes(normalized)
        || item.targetVerseKey.includes(normalized)
        || (item.sourceVerse?.surahName.toLowerCase().includes(normalized) ?? false)
        || (item.targetVerse?.surahName.toLowerCase().includes(normalized) ?? false)
        || item.contextNote.toLowerCase().includes(normalized)
        || item.memoryCue.toLowerCase().includes(normalized);
    });
  }, [items, filter, query]);

  return (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter by verse or Surah…"
                className="w-full pl-9 pr-3 py-2 rounded-full border border-line bg-surface text-xs sm:text-sm text-ink"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onAddCustom()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-accent text-accent-ink text-xs font-semibold"
              >
                <Plus className="w-3.5 h-3.5" /> Add Custom Pair
              </button>
              <button
                type="button"
                onClick={() => {
                  setQuizMode((q) => !q);
                  setRevealedQuizIds(new Set());
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold border ${
                  quizMode ? "bg-gold-soft text-gold border-gold-line" : "bg-surface text-ink-soft border-line"
                }`}
              >
                {quizMode ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                {quizMode ? "Quiz On" : "Quiz Me"}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {labels.map((lbl) => (
              <button
                key={lbl}
                type="button"
                onClick={() => setFilter(lbl)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium border ${
                  filter === lbl ? "bg-accent text-accent-ink border-accent" : "bg-surface text-ink-soft border-line"
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          <div className="space-y-4">
            {filteredItems.map((item) => (
              <MutashabihatDiffCard
                key={item.id}
                item={item}
                script={script}
                quizMasked={quizMode && !revealedQuizIds.has(item.id)}
                onRevealQuiz={() => setRevealedQuizIds((prev) => new Set(prev).add(item.id))}
                onDeleteCustom={(id) => void onDeleteCustom(id)}
              />
            ))}
          </div>
        </div>

  );
}
