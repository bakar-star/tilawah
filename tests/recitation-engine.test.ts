import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { createEngine, loadReferenceIndex } from "@tilawa/core";
import { buildPassage } from "../src/lib/recitation/words";
import { computeStats, createTrackerState, finalizeTracker, listMistakes, reduceEvent, type TrackerEvent } from "../src/lib/recitation/tracker";
import type { VerseDTO } from "../src/lib/types";

/**
 * Drives the REAL Tilawa tracker + checker with phoneme evidence built from the SDK's own reference (no neural
 * model, no audio). This tests our event reducer and word numbering against genuine engine output. It does not
 * test speech recognition accuracy, which needs the model and real recordings.
 */
const REF = "node_modules/@tilawa/core/assets/ref-v3.json";
const DATA = "public/data/surahs/1.json";
const skip = !existsSync(REF) || !existsSync(DATA);

type Ref = { inventory: unknown; ayahs: { s: number; a: number; w: string[]; p: string }[] };

function evidenceFor(ref: Ref, surah: number, from: number, to: number, edit: (words: string[][], ayah: number) => string[][]) {
  let frame = 0;
  const phonemes: { p: string; start: number; end: number; conf: number }[] = [];
  for (let a = from; a <= to; a++) {
    const ay = ref.ayahs.find((x) => x.s === surah && x.a === a)!;
    const words = edit(ay.p.split("|").map((w) => [...w]), a);
    words.forEach((w, wi) => {
      for (const ch of w) { phonemes.push({ p: ch, start: frame, end: frame + 2, conf: 0.97 }); frame += 2; }
      if (wi < words.length - 1) { phonemes.push({ p: "|", start: frame, end: frame + 1, conf: 0.97 }); frame += 1; }
    });
    frame += 25;
  }
  return { inventory: "tilawa-atomic-v3", frameMs: 40, phonemes };
}

function run(ref: Ref, edit: Parameters<typeof evidenceFor>[4]) {
  const index = loadReferenceIndex(ref as never);
  // Stub model: evidence is pushed directly, so no network is ever called.
  const model = { manifest: { id: "synthetic-evidence", inventory: index.inventoryId, frameMs: 40, sampleRate: 16000, tokens: [], states: [] }, backend: { name: "synthetic" }, supported: [] };
  const engine = createEngine({ reference: index, model: model as never });
  const session = engine.startMemorization({ surah: 1, fromAyah: 1, toAyah: 7 });
  const verses = JSON.parse(readFileSync(DATA, "utf8")).verses as VerseDTO[];
  let state = createTrackerState(buildPassage(verses, 1, 7));
  const feed = (evs: unknown[]) => { for (const e of evs as TrackerEvent[]) state = reduceEvent(state, e); };
  session.subscribe((e) => { if (process.env.DBG && e.type === 'position') console.log(JSON.stringify({ st: e.state, exp: e.expected, obs: e.observed.map((o) => o.word), wd: e.withdrawn })); feed([e]); });
  feed(session.pushEvidence(evidenceFor(ref, 1, 1, 7, edit) as never));
  feed(session.endEvidence());
  return finalizeTracker(state);
}

test("a faithful recitation of Al-Fatihah is followed to the end with no mistakes", { skip }, () => {
  const ref = JSON.parse(readFileSync(REF, "utf8")) as Ref;
  const st = computeStats(run(ref, (w) => w));
  assert.equal(st.mistakes, 0);
  assert.equal(st.matched, st.totalWords);
});

test("a dropped word is reported as an omission at the right place", { skip }, () => {
  const ref = JSON.parse(readFileSync(REF, "utf8")) as Ref;
  const s = run(ref, (w, a) => (a === 2 ? w.filter((_, i) => i !== 1) : w));
  const m = listMistakes(s);
  assert.ok(m.some((x) => x.ayah === 2 && x.kind === "omitted"), JSON.stringify(m));
});

test("a substituted word is flagged at that word and later words are still followed", { skip }, () => {
  const ref = JSON.parse(readFileSync(REF, "utf8")) as Ref;
  // Ayah 5 (إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ): replace the second word with phonemes of another word.
  const s = run(ref, (w, a) => (a === 5 ? w.map((x, i) => (i === 1 ? [...ref.ayahs.find((y) => y.s === 1 && y.a === 3)!.p.split("|")[1]] : x)) : w));
  const m = listMistakes(s);
  assert.ok(m.some((x) => x.ayah === 5 && x.word === 2), JSON.stringify(m));
  assert.equal(computeStats(s).matched >= 25, true);
});
