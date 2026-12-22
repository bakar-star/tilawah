import type { PassageWord } from "./words";
import { wordKey } from "./words";

/**
 * Pure reducer: engine events in, per-word display state out.
 * No React, no audio, no SDK import, so it is cheap to test and the UI only renders what it returns.
 */

// Structural copies of the SDK event shapes we read (see @tilawa/core `EngineEvent`).
export interface WordRefLike { surah: number; ayah: number; word: number }
export interface PositionEventLike {
  type: "position";
  state: "acquiring" | "locked" | "ambiguous" | "lost";
  expected: WordRefLike | null;
  observed: { word: WordRefLike }[];
  withdrawn?: WordRefLike[];
}
export interface CheckerEventLike {
  type: "checker";
  id: string;
  state: "suspected" | "confirmed" | "resolved" | "uncertain";
  errorClass: string;
  location: WordRefLike;
  expected?: string;
  observed?: string;
  due?: true;
}
export type TrackerEvent = PositionEventLike | CheckerEventLike | { type: "capabilities" };

export type MistakeKind = "wrong" | "omitted" | "added" | "skipped";
export type WordStatus = "pending" | "current" | "matched" | "uncertain" | "mistake";

export interface Issue {
  id: string;
  key: string;
  kind: MistakeKind;
  /** "uncertain" = the engine could not decide; the UI asks the reader to repeat the word. */
  level: "mistake" | "uncertain";
  expected?: string;
  observed?: string;
  surah: number;
  ayah: number;
  word: number;
}

export interface TrackerState {
  passage: PassageWord[];
  index: Record<string, number>;
  /** words the reader has got past (set once the engine's cursor moves beyond them) */
  passed: Record<string, true>;
  /** key of the word the reader should say next, or null before start / after the end */
  cursor: string | null;
  engine: PositionEventLike["state"] | "idle";
  issues: Record<string, Issue>;
}

const KIND: Record<string, MistakeKind | undefined> = {
  wrong_word: "wrong",
  omitted_word: "omitted",
  added_word: "added",
  skipped_passage: "skipped",
};

export function createTrackerState(passage: PassageWord[]): TrackerState {
  const index: Record<string, number> = {};
  passage.forEach((w, i) => (index[w.key] = i));
  return { passage, index, passed: {}, cursor: passage[0]?.key ?? null, engine: "idle", issues: {} };
}

const keyOf = (r: WordRefLike) => wordKey(r.surah, r.ayah, r.word);

export function reduceEvent(state: TrackerState, ev: TrackerEvent): TrackerState {
  if (ev.type === "position") return reducePosition(state, ev);
  if (ev.type === "checker") return reduceChecker(state, ev);
  return state;
}

function reducePosition(state: TrackerState, ev: PositionEventLike): TrackerState {
  let passed = state.passed;
  let cursor = state.cursor;
  if (ev.withdrawn?.length) {
    passed = { ...passed };
    for (const w of ev.withdrawn) delete passed[keyOf(w)];
  }
  if (ev.state === "locked") {
    // Both `expected` and `observed` name the word being heard right now (verified against the real engine).
    // Everything before it has been passed; the word itself is "current" until the reader moves on or the session ends.
    const heard = ev.observed[0]?.word ?? ev.expected;
    const at = heard ? state.index[keyOf(heard)] : undefined;
    if (at !== undefined) {
      if (passed === state.passed) passed = { ...passed };
      for (let i = 0; i < at; i++) passed[state.passage[i].key] = true;
      cursor = state.passage[at].key;
    }
  }
  if (passed === state.passed && cursor === state.cursor && ev.state === state.engine) return state;
  return { ...state, passed, cursor, engine: ev.state };
}

function reduceChecker(state: TrackerState, ev: CheckerEventLike): TrackerState {
  const kind = KIND[ev.errorClass];
  if (!kind) return state; // pronunciation / tajweed classes are never shown: not validated
  const key = keyOf(ev.location);
  if (state.index[key] === undefined) return state;
  if (ev.state === "resolved") {
    if (!state.issues[ev.id]) return state;
    const issues = { ...state.issues };
    delete issues[ev.id];
    return { ...state, issues };
  }
  // "suspected" is the engine still thinking: not for display, unless an omission is already owed.
  if (ev.state === "suspected" && !ev.due) return state;
  const level = ev.state === "uncertain" ? "uncertain" : "mistake";
  const issue: Issue = {
    id: ev.id, key, kind, level, expected: ev.expected, observed: ev.observed,
    surah: ev.location.surah, ayah: ev.location.ayah, word: ev.location.word,
  };
  return { ...state, issues: { ...state.issues, [ev.id]: issue } };
}

/**
 * Call once the mic has been stopped and the engine has settled its open decisions: the word the reader was on when
 * they stopped was heard, so it counts as passed (an error on it, if any, already shows as an issue).
 */
export function finalizeTracker(state: TrackerState): TrackerState {
  if (state.engine !== "locked" || !state.cursor || state.passed[state.cursor]) return state;
  return { ...state, passed: { ...state.passed, [state.cursor]: true } };
}

/** Forget everything from `ayah` onwards (resume / retry). Earlier results stay. */
export function restartFromAyah(state: TrackerState, ayah: number): TrackerState {
  const first = state.passage.find((w) => w.ayah >= ayah);
  if (!first) return state;
  const from = state.index[first.key];
  const passed: Record<string, true> = {};
  for (let i = 0; i < from; i++) if (state.passed[state.passage[i].key]) passed[state.passage[i].key] = true;
  const issues: Record<string, Issue> = {};
  for (const [id, it] of Object.entries(state.issues)) if (state.index[it.key] < from) issues[id] = it;
  return { ...state, passed, issues, cursor: first.key, engine: "idle" };
}

export function issueFor(state: TrackerState, key: string): Issue | undefined {
  let found: Issue | undefined;
  for (const it of Object.values(state.issues)) {
    if (it.key !== key) continue;
    if (it.level === "mistake") return it;
    found = it;
  }
  return found;
}

export function wordStatus(state: TrackerState, key: string): WordStatus {
  const it = issueFor(state, key);
  if (it) return it.level === "mistake" ? "mistake" : "uncertain";
  if (state.passed[key]) return "matched";
  if (state.cursor === key) return "current";
  return "pending";
}

export interface TrackerStats {
  totalWords: number;
  matched: number;
  mistakes: number;
  uncertain: number;
  completedAyahs: number;
  /** 0..1 over the words reached so far; null before anything was reached */
  accuracy: number | null;
  /** 0..1 of the passage the cursor has moved through */
  progress: number;
}

export function computeStats(state: TrackerState): TrackerStats {
  let matched = 0, mistakes = 0, uncertain = 0;
  const perAyah = new Map<number, { total: number; clean: number }>();
  for (const w of state.passage) {
    const a = perAyah.get(w.ayah) ?? { total: 0, clean: 0 };
    a.total++;
    const s = wordStatus(state, w.key);
    if (s === "matched") { matched++; a.clean++; }
    else if (s === "mistake") mistakes++;
    else if (s === "uncertain") uncertain++;
    perAyah.set(w.ayah, a);
  }
  let completedAyahs = 0;
  perAyah.forEach((a) => { if (a.clean === a.total) completedAyahs++; });
  const reached = matched + mistakes;
  const total = state.passage.length;
  return {
    totalWords: total, matched, mistakes, uncertain, completedAyahs,
    accuracy: reached ? matched / reached : null,
    progress: total ? (matched + mistakes + uncertain) / total : 0,
  };
}

export function listMistakes(state: TrackerState): Issue[] {
  return Object.values(state.issues)
    .filter((i) => i.level === "mistake")
    .sort((a, b) => state.index[a.key] - state.index[b.key]);
}

export const KIND_LABEL: Record<MistakeKind, string> = {
  wrong: "Different word",
  omitted: "Word missed",
  added: "Extra word",
  skipped: "Passage skipped",
};
