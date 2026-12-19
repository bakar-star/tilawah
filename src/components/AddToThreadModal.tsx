"use client";

import { workspaceRequest } from "@/lib/static-api";

import { useDialogFocus } from "@/lib/use-dialog-focus";

import { useEffect, useRef, useState } from "react";
import { Layers, Loader2, Plus, X } from "lucide-react";
import type { ThreadDTO } from "@/lib/types";
import { useTilawah } from "./TilawahProvider";

export function AddToThreadModal({
  verseKey,
  onClose,
}: {
  verseKey: string | null;
  onClose: () => void;
}) {
  const { showToast } = useTilawah();
  const [threads, setThreads] = useState<ThreadDTO[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedId, setSelectedId] = useState<number | "new">("new");
  const [newTitle, setNewTitle] = useState("");
  const [newTag, setNewTag] = useState("Reflection");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!verseKey) return;
    let active = true;
    const timer = window.setTimeout(() => {
      if (!active) return;
      setLoading(true);
      setNote("");
      setNewTitle("");
    }, 0);
    workspaceRequest("/api/threads")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active) return;
        const list = (data?.threads ?? []) as ThreadDTO[];
        setThreads(list);
        setSelectedId(list[0]?.id ?? "new");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [verseKey]);

  const dialogRef = useRef<HTMLDivElement>(null);
  useDialogFocus(Boolean(verseKey), dialogRef, onClose);

  if (!verseKey) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (selectedId === "new") {
        if (!newTitle.trim()) return;
        const res = await workspaceRequest("/api/threads", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: newTitle.trim(),
            tag: newTag,
            initialVerseKey: verseKey,
            initialNote: note.trim(),
          }),
        });
        if (!res.ok) throw new Error("Failed");
        showToast(`Created thread "${newTitle.trim()}" with ${verseKey}`, "success");
      } else {
        const res = await workspaceRequest("/api/threads/items", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            threadId: selectedId,
            verseKey,
            note: note.trim(),
          }),
        });
        if (!res.ok) throw new Error("Failed");
        const target = threads.find((t) => t.id === selectedId);
        showToast(`Added ${verseKey} to "${target?.title ?? "thread"}"`, "success");
      }
      onClose();
    } catch {
      showToast("Could not save to thread. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label="Add verse to study thread"
      onClick={onClose}
    >
      <form
        onSubmit={handleSave}
        className="w-full max-w-md rounded-2xl border border-line bg-surface-elevated dock-shadow overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-line">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-accent" />
            <h3 className="font-serif text-lg font-semibold text-ink">
              Add {verseKey} to Thread
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-wash text-ink-muted"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {loading ? (
            <div className="py-6 flex justify-center text-ink-muted">
              <Loader2 className="w-5 h-5 animate-spin" />
            </div>
          ) : (
            <>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-ink-soft">
                  Choose study thread
                </label>
                <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                  {threads.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setSelectedId(t.id)}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-xl border text-left text-xs transition-colors ${
                        selectedId === t.id
                          ? "border-accent bg-accent-soft/60 text-accent font-semibold"
                          : "border-line bg-canvas/60 text-ink hover:bg-wash"
                      }`}
                    >
                      <span className="truncate">{t.title}</span>
                      <span className="text-xs text-ink-muted ml-2 shrink-0">
                        {t.items.length} verses
                      </span>
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setSelectedId("new")}
                    className={`w-full flex items-center gap-1.5 px-3 py-2 rounded-xl border text-left text-xs transition-colors ${
                      selectedId === "new"
                        ? "border-accent bg-accent-soft/60 text-accent font-semibold"
                        : "border-dashed border-line-strong text-ink-soft hover:bg-wash"
                    }`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Create a new thread
                  </button>
                </div>
              </div>

              {selectedId === "new" && (
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    required
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="e.g., Verses on Tawakkul"
                    className="col-span-2 px-3 py-2 rounded-xl border border-line bg-canvas text-sm text-ink focus:outline-none focus:border-accent"
                  />
                  <select
                    value={newTag}
                    onChange={(e) => setNewTag(e.target.value)}
                    className="px-2.5 py-2 rounded-xl border border-line bg-canvas text-xs text-ink focus:outline-none focus:border-accent"
                  >
                    <option value="Reflection">Reflection</option>
                    <option value="Khutbah">Khutbah</option>
                    <option value="Dua">Dua</option>
                    <option value="Hifz">Hifz</option>
                    <option value="Study">Study</option>
                  </select>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-ink-soft">
                  Personal reflection note (optional)
                </label>
                <textarea
                  rows={3}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Why does this verse connect to your thread?"
                  className="w-full px-3 py-2 rounded-xl border border-line bg-canvas text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent resize-none"
                />
              </div>
            </>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 px-5 py-3.5 bg-wash/50 border-t border-line">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-xl text-xs font-medium text-ink-soft hover:bg-wash"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving || (selectedId === "new" && !newTitle.trim())}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-accent hover:bg-accent-hover text-accent-ink text-xs font-semibold disabled:opacity-50 transition-colors"
          >
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            Save to Thread
          </button>
        </div>
      </form>
    </div>
  );
}
