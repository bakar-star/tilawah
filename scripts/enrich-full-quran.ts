import "dotenv/config";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import { sql } from "drizzle-orm";
import { db, pool } from "../src/db";
import { mutashabihat, roots, verses, verseWords } from "../src/db/schema";
import { normalizeArabic } from "../src/lib/arabic";
import { ROOTS } from "../src/db/seed-data/lexicon";
import { VERSES_PART_1 } from "../src/db/seed-data/surahs-part1";
import { VERSES_PART_2 } from "../src/db/seed-data/surahs-part2";

interface EnrichmentBundle {
  verses: Array<[string, string, string, number, number, string, number]>;
  words: Array<[string, number, string, string, string, string]>;
  roots: Array<[string, string, string, number, number, string, string, string[]]>;
}

const UPSTREAM_SOURCES = {
  tajweed: "https://api.alquran.cloud/v1/quran/quran-tajweed",
  uthmani: "https://api.alquran.cloud/v1/quran/quran-uthmani",
  warsh: "https://cdn.jsdelivr.net/gh/fawazahmed0/quran-api@1/editions/ara-quranwarsh.min.json",
  morphology: "https://raw.githubusercontent.com/mustafa0x/quran-morphology/master/quran-morphology.txt",
} as const;

async function fetchOrReadCached(fileName: string, url: string): Promise<string> {
  const target = path.join(os.tmpdir(), fileName);
  if (fs.existsSync(target) && fs.statSync(target).size > 0) {
    return fs.readFileSync(target, "utf8");
  }
  console.log(`Downloading ${url}...`);
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed to download ${url}: HTTP ${res.status}`);
  }
  const text = await res.text();
  fs.writeFileSync(target, text, "utf8");
  return text;
}

const EXTRA_MUTASHABIHAT = [
  { sourceVerseKey: "2:35", targetVerseKey: "7:19", similarityLabel: "Particle Difference", sourceHighlight: "فَكُلَا مِنْهَا رَغَدًا حَيْثُ شِئْتُمَا وَلَا تَقْرَبَا", targetHighlight: "فَكُلَا مِنْ حَيْثُ شِئْتُمَا وَلَا تَقْرَبَا", sourceHighlightEn: "eat in abundance (raghadan) wherever you will", targetHighlightEn: "eat from wherever you will (no raghadan)", contextNote: "Just like Al-Baqarah 2:58 vs Al-A'raf 7:161, Al-Baqarah mentions 'raghadan' (abundance) and emphasizes God's generous gift.", memoryCue: "Al-Baqarah always adds رَغَدًا (abundance)." },
  { sourceVerseKey: "2:127", targetVerseKey: "3:35", similarityLabel: "Opening Phrase", sourceHighlight: "رَبَّنَا تَقَبَّلْ مِنَّا إِنَّكَ أَنتَ السَّمِيعُ الْعَلِيمُ", targetHighlight: "رَبِّ إِنِّي نَذَرْتُ لَكَ ... فَتَقَبَّلْ مِنِّي إِنَّكَ أَنتَ السَّمِيعُ الْعَلِيمُ", sourceHighlightEn: "Our Lord, accept from us (plural)", targetHighlightEn: "accept from me (singular — wife of Imran)", contextNote: "Ibrahim and Ismail pray together in plural (تَقَبَّلْ مِنَّا); Hannah (mother of Maryam) prays alone in singular (فَتَقَبَّلْ مِنِّي).", memoryCue: "Two builders (2:127) = مِنَّا; one mother (3:35) = مِنِّي." },
  { sourceVerseKey: "2:216", targetVerseKey: "2:232", similarityLabel: "Ending Shift", sourceHighlight: "وَاللَّهُ يَعْلَمُ وَأَنتُمْ لَا تَعْلَمُونَ", targetHighlight: "وَاللَّهُ يَعْلَمُ وَأَنتُمْ لَا تَعْلَمُونَ", sourceHighlightEn: "You may dislike something good for you", targetHighlightEn: "Refrain from blocking reconciliation", contextNote: "Same closing reassurance appears in both verses about human shortsightedness vs divine wisdom.", memoryCue: "Both trust Allah's wider vision when rulings feel emotionally heavy." },
  { sourceVerseKey: "3:185", targetVerseKey: "21:35", similarityLabel: "Ending Shift", sourceHighlight: "كُلُّ نَفْسٍ ذَائِقَةُ الْمَوْتِ وَإِنَّمَا تُوَفَّوْنَ أُجُورَكُمْ", targetHighlight: "كُلُّ نَفْسٍ ذَائِقَةُ الْمَوْتِ وَنَبْلُوكُم بِالشَّرِّ وَالْخَيْرِ", sourceHighlightEn: "You will be paid your full wages on Judgment Day", targetHighlightEn: "We test you with evil and with good as trial", contextNote: "Ali 'Imran highlights final recompense; Al-Anbiya highlights earthly tests; Al-'Ankabut 29:57 adds 'then to Us you will be returned'.", memoryCue: "3:185 = wages; 21:35 = test (good & evil); 29:57 = return to Us." },
  { sourceVerseKey: "6:151", targetVerseKey: "17:31", similarityLabel: "Word Order Swap", sourceHighlight: "وَلَا تَقْتُلُوا أَوْلَادَكُم مِّنْ إِمْلَاقٍ نَّحْنُ نَرْزُقُكُمْ وَإِيَّاهُمْ", targetHighlight: "وَلَا تَقْتُلُوا أَوْلَادَكُمْ خَشْيَةَ إِمْلَاقٍ نَّحْنُ نَرْزُقُهُمْ وَإِيَّاكُمْ", sourceHighlightEn: "because of current poverty → We provide for YOU and them", targetHighlightEn: "out of fear of future poverty → We provide for THEM and you", contextNote: "Subtle precision! If parents are ALREADY poor (min imlaq), reassure them FIRST (narzuqukum wa iyyahum). If parents merely FEAR future poverty (khashyata imlaq), reassure them about the CHILD first (narzuquhum wa iyyakum).", memoryCue: "Already poor (6:151) = YOU first; fear child's cost (17:31) = THEM first." },
  { sourceVerseKey: "2:170", targetVerseKey: "31:21", similarityLabel: "Word Order Swap", sourceHighlight: "أَوَلَوْ كَانَ آبَاؤُهُمْ لَا يَعْقِلُونَ شَيْئًا وَلَا يَهْتَدُونَ", targetHighlight: "أَوَلَوْ كَانَ الشَّيْطَانُ يَدْعُوهُمْ إِلَىٰ عَذَابِ السَّعِيرِ", sourceHighlightEn: "Even if their fathers understood nothing and were not guided?", targetHighlightEn: "Even if Satan is inviting them to the punishment of the Blaze?", contextNote: "Both open with 'When it is said to them: follow what Allah sent down...' yet diverge sharply on the rhetorical follow-up.", memoryCue: "2:170 questions blind tradition (fathers); 31:21 exposes who actually calls (Shaytan)." },
  { sourceVerseKey: "10:1", targetVerseKey: "12:1", similarityLabel: "Opening Phrase", sourceHighlight: "تِلْكَ آيَاتُ الْكِتَابِ الْحَكِيمِ", targetHighlight: "تِلْكَ آيَاتُ الْكِتَابِ الْمُبِينِ", sourceHighlightEn: "Verses of the Wise Book (Yunus)", targetHighlightEn: "Verses of the Clear Book (Yusuf)", contextNote: "Both open with Alif-Lam-Ra! Yunus emphasizes wisdom (al-Hakim), while Yusuf narrates the most vivid, clear story (al-Mubin).", memoryCue: "Yunus = الْحَكِيمِ; Yusuf = الْمُبِينِ (clear narrative)." },
  { sourceVerseKey: "15:1", targetVerseKey: "27:1", similarityLabel: "Word Order Swap", sourceHighlight: "تِلْكَ آيَاتُ الْكِتَابِ وَقُرْآنٍ مُّبِينٍ", targetHighlight: "تِلْكَ آيَاتُ الْقُرْآنِ وَكِتَابٍ مُّبِينٍ", sourceHighlightEn: "the Book AND a clear Quran (Al-Hijr)", targetHighlightEn: "the Quran AND a clear Book (An-Naml)", contextNote: "Classic exact inversion! Al-Hijr puts al-Kitab first; An-Naml puts al-Quran first.", memoryCue: "Al-Hijr (15) = Kitab first; An-Naml (27) = Quran first." },
  { sourceVerseKey: "20:114", targetVerseKey: "23:116", similarityLabel: "Ending Shift", sourceHighlight: "فَتَعَالَى اللَّهُ الْمَلِكُ الْحَقُّ وَلَا تَعْجَلْ بِالْقُرْآنِ", targetHighlight: "فَتَعَالَى اللَّهُ الْمَلِكُ الْحَقُّ لَا إِلَٰهَ إِلَّا هُوَ", sourceHighlightEn: "High above all is Allah, the True King — do not rush the Quran", targetHighlightEn: "High above all is Allah, the True King — no deity except Him", contextNote: "Taha continues with receiving revelation patiently; Al-Mu'minun closes with Tawhid and Lord of the Noble Throne.", memoryCue: "20:114 links to revelation (رَّبِّ زِدْنِي عِلْمًا); 23:116 ends on Tawhid." },
  { sourceVerseKey: "36:4", targetVerseKey: "43:61", similarityLabel: "Opening Phrase", sourceHighlight: "عَلَىٰ صِرَاطٍ مُّسْتَقِيمٍ", targetHighlight: "هَٰذَا صِرَاطٌ مُّسْتَقِيمٌ", sourceHighlightEn: "Upon a straight path (Ya-Sin)", targetHighlightEn: "This is a straight path (Az-Zukhruf)", contextNote: "Identical ending phrase with preposition vs demonstrative pronoun.", memoryCue: "Ya-Sin describes the Prophet's stance: عَلَىٰ (upon)." },
  { sourceVerseKey: "55:13", targetVerseKey: "55:16", similarityLabel: "Refrain", sourceHighlight: "فَبِأَيِّ آلَاءِ رَبِّكُمَا تُكَذِّبَانِ (after balance & earth)", targetHighlight: "فَبِأَيِّ آلَاءِ رَبِّكُمَا تُكَذِّبَانِ (after human & jinn)", sourceHighlightEn: "Refrain after cosmic balance & earth", targetHighlightEn: "Refrain after creation of human & jinn", contextNote: "Appears 31 times in Surah Ar-Rahman — memorizers anchor the verse BEFORE each refrain.", memoryCue: "Track the cluster theme right before each refrain." },
  { sourceVerseKey: "68:52", targetVerseKey: "81:27", similarityLabel: "Ending Shift", sourceHighlight: "وَمَا هُوَ إِلَّا ذِكْرٌ لِّلْعَالَمِينَ", targetHighlight: "إِنْ هُوَ إِلَّا ذِكْرٌ لِّلْعَالَمِينَ", sourceHighlightEn: "Uses 'Wa mā huwa' (Al-Qalam)", targetHighlightEn: "Uses 'In huwa' (At-Takwir)", contextNote: "Two Surahs close with almost identical declarations about the Quran being a reminder to all worlds.", memoryCue: "Al-Qalam (68) starts with وَمَا; At-Takwir (81) starts with إِنْ." },
  { sourceVerseKey: "102:3", targetVerseKey: "102:4", similarityLabel: "Particle Difference", sourceHighlight: "كَلَّا سَوْفَ تَعْلَمُونَ", targetHighlight: "ثُمَّ كَلَّا سَوْفَ تَعْلَمُونَ", sourceHighlightEn: "No! You are going to know", targetHighlightEn: "Then no! You are going to know", contextNote: "Verse 4 adds 'Thumma' (Then) to intensify the warning.", memoryCue: "v.3 bare كَلَّا → v.4 adds ثُمَّ." },
  { sourceVerseKey: "107:4", targetVerseKey: "104:1", similarityLabel: "Opening Phrase", sourceHighlight: "فَوَيْلٌ لِّلْمُصَلِّينَ", targetHighlight: "وَيْلٌ لِّكُلِّ هُمَزَةٍ لُّمَزَةٍ", sourceHighlightEn: "So woe (with 'fa-') to the heedless worshippers", targetHighlightEn: "Woe (no 'fa-') to every scorner and mocker", contextNote: "Al-Ma'un links directly to the preceding verses with 'fa-', whereas Al-Humazah opens independently without 'fa-'.", memoryCue: "Mid-Surah (107:4) takes فَ; Opening Surah (104:1) drops فَ." },
  { sourceVerseKey: "109:2", targetVerseKey: "109:4", similarityLabel: "Refrain", sourceHighlight: "لَا أَعْبُدُ مَا تَعْبُدُونَ (present verb)", targetHighlight: "وَلَا أَنَا عَابِدٌ مَّا عَبَدتُّمْ (future/constant noun)", sourceHighlightEn: "I do not worship what you worship", targetHighlightEn: "Nor will I be a worshipper of what you worshipped", contextNote: "Notice v.2 has verb تَعْبُدُونَ and v.4 has past عَبَدتُّمْ with noun عَابِدٌ.", memoryCue: "Verb + Present (v.2) → Noun + Past (v.4)." },
  { sourceVerseKey: "2:285", targetVerseKey: "2:286", similarityLabel: "Opening Phrase", sourceHighlight: "آمَنَ الرَّسُولُ بِمَا أُنزِلَ إِلَيْهِ مِن رَّبِّهِ", targetHighlight: "لَا يُكَلِّفُ اللَّهُ نَفْسًا إِلَّا وُسْعَهَا", sourceHighlightEn: "Faith & hearing/obeying — closes with 'to You is the destination'", targetHighlightEn: "Capacity & Rabbana pleas — closes with 'victory over disbelievers'", contextNote: "The paired nightly conclusion of Al-Baqarah (two verses that suffice at night).", memoryCue: "Pair 2:285 (faith) → 2:286 (capacity & forgiveness)." },
  { sourceVerseKey: "2:136", targetVerseKey: "3:84", similarityLabel: "Particle Difference", sourceHighlight: "قُولُوا آمَنَّا بِاللَّهِ وَمَا أُنزِلَ إِلَيْنَا", targetHighlight: "قُلْ آمَنَّا بِاللَّهِ وَمَا أُنزِلَ عَلَيْنَا", sourceHighlightEn: "Say (plural: قُولُوا) … sent down TO us (إِلَيْنَا)", targetHighlightEn: "Say (singular: قُلْ) … sent down UPON us (عَلَيْنَا)", contextNote: "Al-Baqarah addresses the believers collectively (قُولُوا / إِلَيْنَا); Ali 'Imran instructs the Prophet (قُلْ / عَلَيْنَا).", memoryCue: "2:136 = قُولُوا + إِلَيْنَا; 3:84 = قُلْ + عَلَيْنَا." },
  { sourceVerseKey: "3:19", targetVerseKey: "3:85", similarityLabel: "Theme Echo", sourceHighlight: "إِنَّ الدِّينَ عِندَ اللَّهِ الْإِسْلَامُ", targetHighlight: "وَمَن يَبْتَغِ غَيْرَ الْإِسْلَامِ دِينًا فَلَن يُقْبَلَ مِنْهُ", sourceHighlightEn: "Indeed the religion with Allah is Islam", targetHighlightEn: "Whoever seeks a religion other than Islam, never accepted", contextNote: "Twin pillars of Surah Ali 'Imran framing the continuity of submission to one God.", memoryCue: "v.19 defines; v.85 confirms." },
  { sourceVerseKey: "5:44", targetVerseKey: "5:45", similarityLabel: "Ending Shift", sourceHighlight: "فَأُولَٰئِكَ هُمُ الْكَافِرُونَ", targetHighlight: "فَأُولَٰئِكَ هُمُ الظَّالِمُونَ", sourceHighlightEn: "those are the disbelievers (v.44)", targetHighlightEn: "those are the wrongdoers (v.45, and v.47 الفاسقون)", contextNote: "Three consecutive verdicts in Al-Ma'idah: disbelievers (44), wrongdoers (45), defiantly disobedient (47).", memoryCue: "Order: K → Z → F (44 Kāfirūn, 45 Ẓālimūn, 47 Fāsiqūn)." },
  { sourceVerseKey: "18:103", targetVerseKey: "18:104", similarityLabel: "Theme Echo", sourceHighlight: "هَلْ نُنَبِّئُكُم بِالْأَخْسَرِينَ أَعْمَالًا", targetHighlight: "الَّذِينَ ضَلَّ سَعْيُهُمْ فِي الْحَيَاةِ الدُّنْيَا", sourceHighlightEn: "Shall We inform you of the greatest losers in deeds?", targetHighlightEn: "Whose effort is lost while thinking they do well", contextNote: "Beloved closing reminder of Surah Al-Kahf: sincerity matters more than noisy activity.", memoryCue: "Watch sincerity so effort isn't lost while thinking it's good." },
];

// Clean transliteration of an Arabic 3-letter root (e.g. "سمو" -> "s-m-w")
const LETTER_LATIN: Record<string, string> = {
  ا: "a", أ: "a", إ: "i", آ: "a", ب: "b", ت: "t", ث: "th", ج: "j",
  ح: "ḥ", خ: "kh", د: "d", ذ: "dh", ر: "r", ز: "z", س: "s", sh: "sh",
  ش: "sh", ص: "ṣ", ض: "ḍ", ط: "ṭ", ظ: "ẓ", ع: "ʿ", غ: "gh", ف: "f",
  ق: "q", ك: "k", ل: "l", م: "m", ن: "n", ه: "h", و: "w", ي: "y",
  ء: "ʾ", ؤ: "ʾ", ئ: "ʾ", ى: "y",
};

function spaceRoot(raw: string): string {
  return raw.replace(/\s+/g, "").split("").join(" ");
}

function latinRoot(spaced: string): string {
  return spaced
    .split(" ")
    .map((ch) => LETTER_LATIN[ch] ?? ch)
    .join("-");
}

async function runFromBundle(bundlePath: string) {
  const t0 = Date.now();
  console.log(`Loading bundled enrichment archive (${path.basename(bundlePath)})...`);
  const bundle = JSON.parse(
    zlib.gunzipSync(fs.readFileSync(bundlePath)).toString("utf8")
  ) as EnrichmentBundle;

  const curatedKeys = new Set(
    [...VERSES_PART_1, ...VERSES_PART_2].map((v) => v.verseKey)
  );
  const dbVerses = await db
    .select({ verseKey: verses.verseKey, textUthmani: verses.textUthmani })
    .from(verses);
  const uthmaniByKey = new Map(dbVerses.map((v) => [v.verseKey, v.textUthmani]));

  console.log(`Updating ${bundle.verses.length} verses...`);
  for (let i = 0; i < bundle.verses.length; i += 300) {
    const slice = bundle.verses.slice(i, i + 300);
    const values = slice.map(([vk, tj, wa, hq, rk, sj]) => {
      const clean = normalizeArabic(uthmaniByKey.get(vk) ?? "");
      const src = curatedKeys.has(vk) ? "As-Sa'di" : "Tazkirul Quran";
      const safeTj = tj.replace(/\u0672/g, "\u0670");
      return sql`(${vk}, ${safeTj}, ${wa}, ${clean}, ${hq}::int, ${rk}::int, ${sj}, ${src})`;
    });
    await db.execute(sql`
      UPDATE verses AS v
      SET
        tajweed_text = d.tj,
        text_warsh = d.wa,
        text_clean = d.clean,
        hizb_quarter = d.hq,
        ruku = d.rk,
        sajdah = d.sj,
        tafsir_third_source = d.src
      FROM (VALUES ${sql.join(values, sql`,`)}) AS d(vk, tj, wa, clean, hq, rk, sj, src)
      WHERE v.verse_key = d.vk
    `);
  }

  console.log(`Upserting ${bundle.roots.length} roots...`);
  const rootMeta = new Map<string, { latin: string; meaning: string; freq: number }>();
  for (let i = 0; i < bundle.roots.length; i += 250) {
    const batch = bundle.roots.slice(i, i + 250).map(([rAr, rLat, rMean, freq, vc, sw, svk, sk]) => {
      rootMeta.set(rAr, { latin: rLat, meaning: rMean, freq });
      return {
        rootArabic: rAr,
        rootLatin: rLat,
        rootMeaning: rMean,
        frequency: freq,
        verseCount: vc,
        sampleWord: sw,
        sampleVerseKey: svk,
        sampleKeys: sk,
      };
    });
    await db
      .insert(roots)
      .values(batch)
      .onConflictDoUpdate({
        target: roots.rootArabic,
        set: {
          rootLatin: sql`excluded.root_latin`,
          rootMeaning: sql`excluded.root_meaning`,
          frequency: sql`excluded.frequency`,
          verseCount: sql`excluded.verse_count`,
          sampleWord: sql`excluded.sample_word`,
          sampleVerseKey: sql`excluded.sample_verse_key`,
          sampleKeys: sql`excluded.sample_keys`,
        },
      });
  }

  console.log(`Updating ${bundle.words.length} verse_words with morphology...`);
  for (let i = 0; i < bundle.words.length; i += 1000) {
    const slice = bundle.words.slice(i, i + 1000);
    const values = slice.map(([vk, posNum, rAr, lem, posTag, vf]) => {
      const rootKey = rAr || null;
      const rm = rootKey ? rootMeta.get(rootKey) : undefined;
      const rMean =
        rm && rm.meaning !== "Quranic Arabic root" ? rm.meaning : null;
      return sql`(${vk}, ${posNum}::int, ${rootKey}, ${rm?.latin ?? null}, ${rMean}, ${rm?.freq ?? null}::int, ${lem || null}, ${posTag || null}, ${vf || null})`;
    });
    await db.execute(sql`
      UPDATE verse_words AS vw
      SET
        root_arabic = d.r_ar,
        root_latin = d.r_lat,
        root_meaning = COALESCE(d.r_mean, vw.root_meaning),
        root_frequency = d.r_freq,
        lemma = d.lem,
        pos = d.pos,
        verb_form = d.vf
      FROM (VALUES ${sql.join(values, sql`,`)}) AS d(vk, pos_num, r_ar, r_lat, r_mean, r_freq, lem, pos, vf)
      WHERE vw.verse_key = d.vk AND vw.position = d.pos_num
    `);
  }

  for (const m of EXTRA_MUTASHABIHAT) {
    await db.insert(mutashabihat).values({ ...m, workspaceId: null }).onConflictDoNothing();
  }

  console.log(`Enrichment complete from bundle in ${((Date.now() - t0) / 1000).toFixed(1)}s!`);
}

async function run() {
  const fromUpstream = process.argv.includes("--from-upstream");
  const bundlePath = path.join(process.cwd(), "src/db/seed-data/quran-enrichment.json.gz");
  if (!fromUpstream && fs.existsSync(bundlePath)) {
    await runFromBundle(bundlePath);
    return;
  }

  const t0 = Date.now();
  console.log("Fetching tajweed, metadata, warsh, and morphology datasets from upstream...");

  const [tajweedRaw, uthmaniRaw, warshRaw, morphRaw] = await Promise.all([
    fetchOrReadCached("tilawah-aq-tajweed.json", UPSTREAM_SOURCES.tajweed),
    fetchOrReadCached("tilawah-aq-uthmani.json", UPSTREAM_SOURCES.uthmani),
    fetchOrReadCached("tilawah-warsh.json", UPSTREAM_SOURCES.warsh),
    fetchOrReadCached("tilawah-quran-morphology.txt", UPSTREAM_SOURCES.morphology),
  ]);

  const aqTajweed = JSON.parse(tajweedRaw).data.surahs as Array<{
    number: number;
    ayahs: Array<{ numberInSurah: number; text: string }>;
  }>;

  const aqMeta = JSON.parse(uthmaniRaw).data.surahs as Array<{
    number: number;
    ayahs: Array<{
      numberInSurah: number;
      hizbQuarter: number;
      ruku: number;
      sajda: false | { id: number; recommended?: boolean; obligatory?: boolean };
    }>;
  }>;

  const warshArr = JSON.parse(warshRaw).quran as Array<{
    chapter: number;
    verse: number;
    text: string;
  }>;

  const tajweedMap = new Map<string, string>();
  for (const s of aqTajweed) {
    for (const a of s.ayahs) {
      tajweedMap.set(
        `${s.number}:${a.numberInSurah}`,
        a.text.trim().replace(/\u0672/g, "\u0670")
      );
    }
  }

  const metaMap = new Map<
    string,
    { hizbQuarter: number; ruku: number; sajdah: string }
  >();
  for (const s of aqMeta) {
    for (const a of s.ayahs) {
      let sajdah = "";
      if (a.sajda && typeof a.sajda === "object") {
        sajdah = a.sajda.obligatory ? "obligatory" : "recommended";
      }
      metaMap.set(`${s.number}:${a.numberInSurah}`, {
        hizbQuarter: a.hizbQuarter || 1,
        ruku: a.ruku || 1,
        sajdah,
      });
    }
  }

  const warshMap = new Map<string, string>();
  for (const w of warshArr) warshMap.set(`${w.chapter}:${w.verse}`, w.text.trim());

  // 1. Update all 6,236 verses in bulk using a single VALUES/UPDATE statement in batches
  const allDbVerses = await db
    .select({
      verseKey: verses.verseKey,
      textUthmani: verses.textUthmani,
      tafsirAsSadi: verses.tafsirAsSadi,
    })
    .from(verses);

  // Curated 137 verses keep "As-Sa'di"; on-demand ones use "Tazkirul Quran"
  const curatedKeys = new Set(
    [...VERSES_PART_1, ...VERSES_PART_2].map((v) => v.verseKey)
  );

  console.log(`Updating ${allDbVerses.length} verses with tajweed, warsh, hizb, ruku, sajdah, clean text...`);
  const vBatch = 300;
  for (let i = 0; i < allDbVerses.length; i += vBatch) {
    const slice = allDbVerses.slice(i, i + vBatch);
    const values = slice.map((v) => {
      const tj = tajweedMap.get(v.verseKey) ?? "";
      const wa = warshMap.get(v.verseKey) ?? v.textUthmani;
      const meta = metaMap.get(v.verseKey) ?? { hizbQuarter: 1, ruku: 1, sajdah: "" };
      const clean = normalizeArabic(v.textUthmani);
      const src = curatedKeys.has(v.verseKey) ? "As-Sa'di" : "Tazkirul Quran";
      return sql`(${v.verseKey}, ${tj}, ${wa}, ${clean}, ${meta.hizbQuarter}::int, ${meta.ruku}::int, ${meta.sajdah}, ${src})`;
    });
    await db.execute(sql`
      UPDATE verses AS v
      SET
        tajweed_text = d.tj,
        text_warsh = d.wa,
        text_clean = d.clean,
        hizb_quarter = d.hq,
        ruku = d.rk,
        sajdah = d.sj,
        tafsir_third_source = d.src
      FROM (VALUES ${sql.join(values, sql`,`)}) AS d(vk, tj, wa, clean, hq, rk, sj, src)
      WHERE v.verse_key = d.vk
    `);
  }

  // 2. Parse full Quranic morphology (77,429 words -> ~50,268 rooted words + POS/Lemma/Verb Form)
  console.log("Parsing full Quranic morphology...");
  const morphLines = morphRaw.trim().split("\n");

  const wordMorph = new Map<
    string,
    {
      rootSpaced: string | null;
      lemma: string | null;
      pos: string | null;
      verbForm: string | null;
    }
  >();

  // Priority for primary segment inside a word: V > N > P, and prefer segment carrying ROOT
  const rootStats = new Map<
    string,
    { count: number; verses: Set<string>; sampleWord: string; sampleVerseKey: string; sampleKeys: string[] }
  >();

  for (const line of morphLines) {
    const parts = line.split("\t");
    if (parts.length < 4) continue;
    const [loc, form, pos, feats] = parts;
    const [s, a, w] = loc.split(":");
    const key = `${s}:${a}:${w}`;
    const vk = `${s}:${a}`;
    const rm = feats.match(/ROOT:([^|]+)/);
    const lm = feats.match(/LEM:([^|]+)/);
    const vf = feats.match(/VF:([^|]+)/);
    const rootSpaced = rm ? spaceRoot(rm[1]) : null;

    const existing = wordMorph.get(key);
    const shouldReplace =
      !existing ||
      (!existing.rootSpaced && rootSpaced) ||
      (existing.pos === "P" && pos !== "P");
    if (shouldReplace) {
      wordMorph.set(key, {
        rootSpaced: rootSpaced ?? existing?.rootSpaced ?? null,
        lemma: lm ? lm[1] : existing?.lemma ?? null,
        pos: pos || existing?.pos || null,
        verbForm: vf ? vf[1] : existing?.verbForm ?? null,
      });
    }

    if (rootSpaced) {
      let st = rootStats.get(rootSpaced);
      if (!st) {
        st = { count: 0, verses: new Set(), sampleWord: form, sampleVerseKey: vk, sampleKeys: [] };
        rootStats.set(rootSpaced, st);
      }
      st.count += 1;
      if (!st.verses.has(vk)) {
        st.verses.add(vk);
        if (st.sampleKeys.length < 6) st.sampleKeys.push(vk);
      }
    }
  }

  console.log(`Found ${rootStats.size} unique Quranic roots covering ${wordMorph.size} words.`);

  // 3. Populate dedicated `roots` table
  const rootRows = Array.from(rootStats.entries()).map(([rAr, st]) => {
    const lex = ROOTS[rAr];
    return {
      rootArabic: rAr,
      rootLatin: lex?.rootLatin ?? latinRoot(rAr),
      rootMeaning: lex?.rootMeaning ?? "Quranic Arabic root",
      frequency: st.count,
      verseCount: st.verses.size,
      sampleWord: st.sampleWord,
      sampleVerseKey: st.sampleVerseKey,
      sampleKeys: st.sampleKeys,
    };
  });
  for (let i = 0; i < rootRows.length; i += 250) {
    const batch = rootRows.slice(i, i + 250);
    await db
      .insert(roots)
      .values(batch)
      .onConflictDoUpdate({
        target: roots.rootArabic,
        set: {
          rootLatin: sql`excluded.root_latin`,
          rootMeaning: sql`CASE WHEN excluded.root_meaning = 'Quranic Arabic root' AND ${roots.rootMeaning} != '' THEN ${roots.rootMeaning} ELSE excluded.root_meaning END`,
          frequency: sql`excluded.frequency`,
          verseCount: sql`excluded.verse_count`,
          sampleWord: sql`excluded.sample_word`,
          sampleVerseKey: sql`excluded.sample_verse_key`,
          sampleKeys: sql`excluded.sample_keys`,
        },
      });
  }

  // 4. Bulk update all 77,429 verse_words with exact morphology + roots + accurate frequencies
  const allWords = await db
    .select({
      id: verseWords.id,
      verseKey: verseWords.verseKey,
      position: verseWords.position,
      textUthmani: verseWords.textUthmani,
    })
    .from(verseWords);

  // Fill nicer sample words in `roots` from full word Uthmani text
  const betterSample = new Map<string, { word: string; vk: string }>();

  console.log(`Updating ${allWords.length} verse_words with morphology...`);
  const wBatch = 1000;
  for (let i = 0; i < allWords.length; i += wBatch) {
    const slice = allWords.slice(i, i + wBatch);
    const values = slice.map((w) => {
      const m = wordMorph.get(`${w.verseKey}:${w.position}`);
      const rAr = m?.rootSpaced ?? null;
      const lex = rAr ? ROOTS[rAr] : undefined;
      const st = rAr ? rootStats.get(rAr) : undefined;
      if (rAr && !betterSample.has(rAr)) {
        betterSample.set(rAr, { word: w.textUthmani, vk: w.verseKey });
      }
      const rLat = rAr ? (lex?.rootLatin ?? latinRoot(rAr)) : null;
      const rMean = rAr ? (lex?.rootMeaning ?? null) : null;
      const rFreq = st?.count ?? null;
      return sql`(${w.id}::int, ${rAr}, ${rLat}, ${rMean}, ${rFreq}::int, ${m?.lemma ?? null}, ${m?.pos ?? null}, ${m?.verbForm ?? null})`;
    });
    await db.execute(sql`
      UPDATE verse_words AS vw
      SET
        root_arabic = d.r_ar,
        root_latin = d.r_lat,
        root_meaning = COALESCE(d.r_mean, vw.root_meaning),
        root_frequency = d.r_freq,
        lemma = d.lem,
        pos = d.pos,
        verb_form = d.vf
      FROM (VALUES ${sql.join(values, sql`,`)}) AS d(id, r_ar, r_lat, r_mean, r_freq, lem, pos, vf)
      WHERE vw.id = d.id
    `);
    if ((i + wBatch) % 20000 === 0) {
      console.log(`  ...${Math.min(allWords.length, i + wBatch)}/${allWords.length}`);
    }
  }

  // Update sample_word in `roots` with full Uthmani word forms
  const sampleEntries = Array.from(betterSample.entries());
  for (let i = 0; i < sampleEntries.length; i += 300) {
    const vals = sampleEntries
      .slice(i, i + 300)
      .map(([rAr, s]) => sql`(${rAr}, ${s.word}, ${s.vk})`);
    await db.execute(sql`
      UPDATE roots AS r
      SET sample_word = d.sw, sample_verse_key = d.svk
      FROM (VALUES ${sql.join(vals, sql`,`)}) AS d(ra, sw, svk)
      WHERE r.root_arabic = d.ra
    `);
  }

  // 5. Add 20 extra iconic Mutashabihat pairs (total 32 curated pairs!)
  for (const m of EXTRA_MUTASHABIHAT) {
    await db
      .insert(mutashabihat)
      .values({ ...m, workspaceId: null })
      .onConflictDoNothing();
  }

  console.log(`Enrichment complete in ${((Date.now() - t0) / 1000).toFixed(1)}s!`);
}

run()
  .catch((e) => {
    console.error("Enrichment failed:", e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
