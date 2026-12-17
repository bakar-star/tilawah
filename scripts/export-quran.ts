/** Export the bundled corpus for a static frontend, without a database server. */
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { resolve, join } from "node:path";
import { gunzipSync } from "node:zlib";
import { detectTajweedHotspots, normalizeArabic } from "../src/lib/arabic";
import { getWordAudioUrl, type VerseDTO, type SurahDTO } from "../src/lib/types";
import { SEED_SURAHS, VERSES_PART_1 } from "../src/db/seed-data/surahs-part1";
import { VERSES_PART_2 } from "../src/db/seed-data/surahs-part2";
import { SEED_MOOD_PATHWAYS, SEED_MUTASHABIHAT } from "../src/db/seed-data/extras";
import { EXTRA_MUTASHABIHAT } from "../src/db/seed-data/extra-mutashabihat";
import { resolveWord } from "../src/db/seed-data/lexicon";

type CompactVerse = { k: string; s: number; a: number; j: number; p: number; ls: number; le: number; u: string; i: string; e: string; t: string; w: [string, string, string, string, number][] };
type CompactSurah = Pick<SurahDTO, "id" | "nameArabic" | "nameTranslit" | "nameEnglish" | "revelationPlace" | "totalVerses" | "bismillahPre" | "juzStart" | "pageStart" | "pageEnd">;
type Enrichment = {
  verses: [string, string, string, number, number, string, number][];
  words: [string, number, string, string, string, string][];
  roots: [string, string, string, number, number, string, string, string[]][];
};
const readBundle = <T>(filename: string): T => JSON.parse(gunzipSync(readFileSync(resolve("src/db/seed-data", filename))).toString("utf8")) as T;
const corpus = readBundle<{ surahs: CompactSurah[]; verses: CompactVerse[] }>("quran-full.json.gz");
const enrichment = readBundle<Enrichment>("quran-enrichment.json.gz");
if (corpus.surahs.length !== 114 || corpus.verses.length !== 6236 || enrichment.verses.length !== 6236 || enrichment.words.length !== 77429) throw new Error("Quran archives are incomplete");
const output = resolve(process.argv[2] ?? "public/data");
mkdirSync(join(output, "surahs"), { recursive: true });
const summaries = new Map(SEED_SURAHS.filter((s) => s.isComplete).map((s) => [s.id, s.summary]));
const curated = new Map([...VERSES_PART_1, ...VERSES_PART_2].map((v) => [v.verseKey, v]));
const metaByVerse = new Map(enrichment.verses.map((v) => [v[0], v]));
const morphByWord = new Map(enrichment.words.map((w) => [`${w[0]}:${w[1]}`, w]));
const roots = enrichment.roots.map(([rootArabic, rootLatin, rootMeaning, frequency, verseCount, sampleWord, sampleVerseKey, sampleKeys]) => ({ rootArabic, rootLatin, rootMeaning, frequency, verseCount, sampleWord, sampleVerseKey, sampleKeys })).sort((a, b) => b.frequency - a.frequency);
const rootMeta = new Map(roots.map((root) => [root.rootArabic, root]));
const surahs: SurahDTO[] = corpus.surahs.map((s) => ({ ...s, seededVersesCount: s.totalVerses, isComplete: true, summary: summaries.get(s.id) ?? `Complete ${s.totalVerses}-verse ${s.revelationPlace === "Madinah" ? "Madinan" : "Makkan"} Surah ("${s.nameEnglish}"), Juz ${s.juzStart} · ${s.pageStart === s.pageEnd ? `Page ${s.pageStart}` : `Pages ${s.pageStart}–${s.pageEnd}`}.`, estimatedPackKb: Math.max(40, s.totalVerses * 55) }));
const surahMap = new Map(surahs.map((s) => [s.id, s]));
const rootMap: Record<string, Record<string, string[]>> = {};
const bySurah = new Map<number, VerseDTO[]>();
const verseMap = new Map<string, VerseDTO>();
const pages = new Map<number, { pageNumber: number; juz: number; surahNames: Set<string>; firstVerseKey: string; verseCount: number; isFullMadani: boolean }>();
const searchIndex: (string | number)[][] = [];
let wordId = 0;
for (const [index, v] of corpus.verses.entries()) {
  const c = curated.get(v.k), meta = metaByVerse.get(v.k);
  if (!meta) throw new Error(`Missing enrichment for ${v.k}`);
  const words = v.w.map(([uth, indo, translit, meaning, lineNumber], index) => {
    const position = index + 1, morph = morphByWord.get(`${v.k}:${position}`), fallback = resolveWord(uth);
    const root = morph?.[2] ? rootMeta.get(morph[2]) : undefined;
    const rootArabic = morph?.[2] || fallback.root?.rootArabic || null;
    if (rootArabic) {
      const key = rootArabic.replace(/\s+/g, "");
      rootMap[key] ??= {};
      rootMap[key][v.k] ??= [];
      if (!rootMap[key][v.k].includes(uth)) rootMap[key][v.k].push(uth);
    }
    return { id: ++wordId, verseKey: v.k, position, textUthmani: uth, textIndopak: indo || uth, transliteration: translit || fallback.transliteration, meaningEn: meaning || fallback.meaningEn, rootArabic, rootLatin: root?.rootLatin ?? fallback.root?.rootLatin ?? null, rootMeaning: root?.rootMeaning ?? fallback.root?.rootMeaning ?? null, rootFrequency: root?.frequency ?? fallback.root?.rootFrequency ?? null, lemma: morph?.[3] || null, pos: morph?.[4] || null, verbForm: morph?.[5] || null, lineNumber: lineNumber || v.ls || 1, audioUrl: getWordAudioUrl(v.k, position) };
  });
  const verse: VerseDTO = { id: index + 1, verseKey: v.k, surahId: v.s, ayahNumber: v.a, juz: v.j, pageNumber: v.p, lineStart: v.ls, lineEnd: v.le, textUthmani: v.u, textIndopak: v.i, textWarsh: meta[2], tajweedText: meta[1].replace(/\u0672/g, "\u0670"), translationEn: v.e, transliteration: v.t, durationSec: c?.durationSec ?? Math.max(2.4, Number((Math.max(1, v.w.length) * 0.62).toFixed(1))), hizbQuarter: meta[3], ruku: meta[4], sajdah: meta[5], tafsirIbnKathir: c?.ibnKathir ?? "", tafsirJalalayn: c?.jalalayn ?? "", tafsirAsSadi: c?.asSadi ?? "", tafsirThirdSource: c ? "As-Sa'di" : "Tazkirul Quran", tajweedHotspots: detectTajweedHotspots(v.w.map((w) => w[0])), words, mutashabihat: [] };
  verseMap.set(v.k, verse);
  const list = bySurah.get(v.s) ?? []; list.push(verse); bySurah.set(v.s, list);
  const page = pages.get(v.p) ?? { pageNumber: v.p, juz: v.j, surahNames: new Set<string>(), firstVerseKey: v.k, verseCount: 0, isFullMadani: true };
  page.surahNames.add(surahMap.get(v.s)?.nameTranslit ?? `Surah ${v.s}`); page.verseCount++; pages.set(v.p, page);
  searchIndex.push([v.k, v.s, v.p, v.j, normalizeArabic(v.u), v.u, v.e, v.t]);
}
const formatRef = (key: string) => { const v = verseMap.get(key); return v ? { verseKey: key, surahId: v.surahId, surahName: surahMap.get(v.surahId)?.nameTranslit ?? `Surah ${v.surahId}`, textUthmani: v.textUthmani, textIndopak: v.textIndopak, translationEn: v.translationEn } : undefined; };
const mutashabihat = [...SEED_MUTASHABIHAT, ...EXTRA_MUTASHABIHAT].map((m, index) => ({ ...m, id: index + 1, workspaceId: null, sourceVerse: formatRef(m.sourceVerseKey), targetVerse: formatRef(m.targetVerseKey) }));
for (const item of mutashabihat) { verseMap.get(item.sourceVerseKey)?.mutashabihat.push(item); verseMap.get(item.targetVerseKey)?.mutashabihat.push(item); }
const write = (name: string, value: unknown) => writeFileSync(join(output, name), JSON.stringify(value));
for (const surah of surahs) write(`surahs/${surah.id}.json`, { surah, verses: bySurah.get(surah.id) ?? [] });
write("meta.json", { surahs, pages: [...pages.values()].sort((a, b) => a.pageNumber - b.pageNumber).map((p) => ({ ...p, surahNames: [...p.surahNames].sort() })), roots, mutashabihat, moods: SEED_MOOD_PATHWAYS.map((m, index) => ({ ...m, id: index + 1 })) });
write("search-index.json", searchIndex);
write("root-map.json", rootMap);
console.log(`Exported ${surahs.length} surahs, ${verseMap.size} verses, ${wordId} words, ${pages.size} pages and ${roots.length} roots to ${output}.`);
