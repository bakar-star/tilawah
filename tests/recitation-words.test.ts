import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { verseWordTexts, buildPassage } from "../src/lib/recitation/words";
import type { VerseDTO } from "../src/lib/types";

const root = path.resolve(__dirname, "..");
const refPath = path.join(root, "node_modules/@tilawa/core/assets/ref-v3.json");
const dataDir = path.join(root, "public/data/surahs");
const ready = fs.existsSync(refPath) && fs.existsSync(dataDir);

test("our word numbering matches the recognition engine's for every ayah", { skip: !ready && "run npm run dev once to generate public/data" }, () => {
  const ref = JSON.parse(fs.readFileSync(refPath, "utf8")) as { ayahs: Array<{ s: number; a: number; w: string[] }> };
  const counts = new Map(ref.ayahs.map((a) => [`${a.s}:${a.a}`, a.w.length]));
  let checked = 0;
  const bad: string[] = [];
  for (let id = 1; id <= 114; id++) {
    const data = JSON.parse(fs.readFileSync(path.join(dataDir, `${id}.json`), "utf8")) as { verses: VerseDTO[] };
    for (const v of data.verses) {
      checked++;
      const ours = verseWordTexts(v).length;
      if (ours !== counts.get(`${v.surahId}:${v.ayahNumber}`)) bad.push(`${v.verseKey}: ${ours} vs ${counts.get(`${v.surahId}:${v.ayahNumber}`)}`);
    }
  }
  assert.equal(checked, 6236);
  assert.deepEqual(bad, []);
});

test("pause signs attach to the previous word and phrases split", () => {
  const v = { words: [{ textUthmani: "عَرَبِيًّۭا ۚ" }, { textUthmani: "بَعْدَ مَا" }], textUthmani: "" } as unknown as VerseDTO;
  assert.deepEqual(verseWordTexts(v), ["عَرَبِيًّۭا ۚ", "بَعْدَ", "مَا"]);
});

test("passage words carry engine numbering and stay in range", () => {
  const verses = [1, 2, 3].map((n) => ({ surahId: 1, ayahNumber: n, verseKey: `1:${n}`, textUthmani: "a b", words: [{ textUthmani: "a" }, { textUthmani: "b" }] })) as unknown as VerseDTO[];
  const p = buildPassage(verses, 2, 3);
  assert.deepEqual(p.map((w) => w.key), ["1:2:1", "1:2:2", "1:3:1", "1:3:2"]);
});
