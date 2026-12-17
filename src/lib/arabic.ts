import type { TajweedHotspot } from "@/lib/quran-types";

const ARABIC_INDIC_DIGITS = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];

export function toArabicDigits(num: number): string {
  return String(num)
    .split("")
    .map((d) => {
      const n = Number(d);
      return Number.isNaN(n) ? d : ARABIC_INDIC_DIGITS[n];
    })
    .join("");
}

/**
 * Strips Arabic diacritics (tashkeel) and normalizes alif/ya/ta-marbuta for fuzzy search & root lookup.
 */
export function normalizeArabic(input: string): string {
  return (
    input
      // Expand Uthmani spelling quirks before stripping tashkeel (fixes الكتاب, الصلاة, الزكاة, الحياة)
      .replace(/([^\u0620-\u064A\u0671])\u0640?\u0670/g, "$1ا")
      .replace(/([بتثجحخدذرزسشصضطظعغفقكلمنهوي])\u0640?\u0670/g, "$1ا")
      .replace(/و\u0670/g, "ا")
      .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, "")
      .replace(/[أإآٱ]/g, "ا")
      .replace(/ى/g, "ي")
      .replace(/ؤ/g, "و")
      .replace(/ئ/g, "ي")
      .replace(/ة/g, "ه")
      .replace(/الصلواه|الصلوه/g, "الصلاه")
      .replace(/صلواه|صلوه/g, "صلاه")
      .replace(/الزكواه|الزكوه/g, "الزكاه")
      .replace(/زكواه|زكوه/g, "زكاه")
      .replace(/الحيواه|الحيوه/g, "الحياه")
      .replace(/حيواه|حيوه/g, "حياه")
      .replace(/الربوا/g, "الربا")
      .replace(/الكتب/g, "الكتاب")
      .replace(/كتب(?=[\s]|$)/g, "كتاب")
      .replace(/السموت/g, "السماوات")
      .replace(/الرحمن/g, "الرحمان")
      .replace(/العلمين/g, "العالمين")
      .replace(/\s+/g, " ")
      .trim()
  );
}

/**
 * Converts Uthmani orthographic markers to familiar IndoPak / South Asian & West African Naskh conventions
 * (plain alif instead of alif waslah, superscript standing fatha, explicit jazm/sukoon, open ha/ya styling).
 */
export function toIndopakScript(uthmani: string): string {
  return uthmani
    .replace(/\u0671/g, "\u0627") // Alif waslah ٱ -> plain ا
    .replace(/\u06E1/g, "\u0652") // Uthmani small high dotless head of khah -> standard sukoon
    .replace(/\u06DF/g, "\u0652") // Small high rounded zero -> sukoon mark
    .replace(/\u06E4/g, "\u0653") // Small high maddah -> standard maddah above
    .replace(/هَٰذَا/g, "هٰذَا")
    .replace(/ذَٰلِكَ/g, "ذٰلِكَ")
    .replace(/مَٰلِكِ/g, "مٰلِكِ")
    .replace(/مَالِكِ/g, "مٰلِكِ")
    .replace(/الرَّحْمَٰنِ/g, "الرَّحْمٰنِ")
    .replace(/الرَّحْمَٰنُ/g, "الرَّحْمٰنُ")
    .replace(/الْعَالَمِينَ/g, "الْعٰلَمِيْنَ")
    .replace(/الْعَٰلَمِينَ/g, "الْعٰلَمِيْنَ")
    .replace(/الصِّرَاطَ/g, "الصِّرَاطَ")
    .replace(/الصَّلَاةَ/g, "الصَّلٰوةَ")
    .replace(/الصَّلَوٰةَ/g, "الصَّلٰوةَ")
    .replace(/الزَّكَاةَ/g, "الزَّكٰوةَ")
    .replace(/الْحَيَاةَ/g, "الْحَيٰوةَ")
    .replace(/الْحَيَاةِ/g, "الْحَيٰوةِ")
    .replace(/السَّمَاوَاتِ/g, "السَّمٰوٰتِ")
    .replace(/سَمَاوَاتٍ/g, "سَمٰوٰتٍ")
    .replace(/تَبَارَكَ/g, "تَبٰرَكَ")
    .replace(/كِتَابَ/g, "كِتٰبَ")
    .replace(/الْكِتَابُ/g, "الْكِتٰبُ")
    .replace(/الْكِتَابَ/g, "الْكِتٰبَ")
    .replace(/الْكِتَابِ/g, "الْكِتٰبِ")
    .replace(/عَذَابٌ/g, "عَذَابٌ")
    .replace(/إِلَٰهَ/g, "اِلٰهَ")
    .replace(/إِلَٰهِ/g, "اِلٰهِ")
    .replace(/إِنَّ/g, "اِنَّ")
    .replace(/إِنَّا/g, "اِنَّا")
    .replace(/إِذَا/g, "اِذَا")
    .replace(/إِلَى/g, "اِلٰى")
    .replace(/إِيَّاكَ/g, "اِيَّاكَ")
    .replace(/إِلَّا/g, "اِلَّا")
    .replace(/أُولَٰئِكَ/g, "اُولٰٓئِكَ")
    .replace(/مَلَائِكَتِهِ/g, "مَلٰٓئِكَتِهٖ")
    .replace(/آمَنُوا/g, "اٰمَنُوْا")
    .replace(/آمَنَ/g, "اٰمَنَ")
    .replace(/آتِنَا/g, "اٰتِنَا")
    .replace(/الْآخِرَةِ/g, "الْاٰخِرَةِ")
    .replace(/رَبَّنَا/g, "رَبَّنَآ")
    .replace(/يَا أَيُّهَا/g, "يٰٓاَيُّهَا")
    .replace(/قُلْ/g, "قُلْ")
    .replace(/عَلَىٰ/g, "عَلٰى")
    .replace(/مُوسَىٰ/g, "مُوْسٰى")
    .replace(/الْهُدَىٰ/g, "الْهُدٰى")
    .replace(/الضُّحَىٰ/g, "الضُّحٰى")
    .replace(/سَجَىٰ/g, "سَجٰى")
    .replace(/قَلَىٰ/g, "قَلٰى")
    .replace(/الْأُولَىٰ/g, "الْاُوْلٰى")
    .replace(/فَتَرْضَىٰ/g, "فَتَرْضٰى")
    .replace(/فَآوَىٰ/g, "فَاٰوٰى")
    .replace(/فَهَدَىٰ/g, "فَهَدٰى")
    .replace(/فَأَغْنَىٰ/g, "فَاَغْنٰى");
}

/**
 * Generates restrained "Smart Tajweed Hotspots" for a verse — ONLY tricky spots:
 * - Mandatory elongation (maddah ٓ or 4-6 count madd before hamzah/shaddah)
 * - Subtle Qalqalah (ق ط ب ج د carrying sukoon, or resting at end of verse)
 * - Silent / skipped letters (plural waw-alif وْا / وا, solar lam, alif waslah mid-verse)
 * - Ghunnah on doubled نّ / مّ
 * Capped sensibly so the page stays calm and never turns into a rainbow.
 */
export function detectTajweedHotspots(words: string[]): TajweedHotspot[] {
  const hotspots: TajweedHotspot[] = [];
  const qalqalahLetters = ["ق", "ط", "ب", "ج", "د"];

  words.forEach((word, idx) => {
    const pos = idx + 1;
    // Skip standalone Quranic stop/sajdah/rub-el-hizb ornament tokens
    const bare = word.replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, "");
    if (!bare) return;

    // 1. Mandatory Madd (explicit Uthmani maddah \u0653 or \u06E4)
    if (word.includes("\u0653") || word.includes("\u06E4")) {
      const hasShaddahAfterMadd = /[\u0653\u06E4][^\s]{1,2}\u0651/.test(word);
      const isMuqattaah = /^الٓمٓ|^حمٓ|^طسٓ|^يسٓ|^صٓ|^قٓ|^نٓ|^الٓر|^الٓمٓصٓ|^كهيعٓصٓ/.test(word);
      const isLazim = hasShaddahAfterMadd || isMuqattaah;
      hotspots.push({
        wordIndex: pos,
        type: "madd",
        rule: isLazim ? "Madd Lazim (6 counts)" : "Madd (4–5 counts)",
        tip: isLazim
          ? "Hold the elongated vowel steadily for a full 6 counts before moving on."
          : "Elongate the marked vowel 4–5 counts cleanly before the hamzah.",
      });
      return;
    }

    // 2. Subtle Qalqalah (Uthmani sukoon \u06E1 or \u0652 on ق ط ب ج د, or end-of-verse stop)
    const hasMidQalqalah = qalqalahLetters.some(
      (ch) => word.includes(`${ch}\u06E1`) || word.includes(`${ch}\u0652`)
    );
    const lastChar = bare[bare.length - 1];
    const isVerseEndQalqalah =
      idx === words.length - 1 && qalqalahLetters.includes(lastChar);

    if (hasMidQalqalah || isVerseEndQalqalah) {
      hotspots.push({
        wordIndex: pos,
        type: "qalqalah",
        rule: isVerseEndQalqalah ? "Qalqalah Kubra (Stop)" : "Qalqalah Sughra",
        tip: isVerseEndQalqalah
          ? `When pausing at the end of the ayah, release (${lastChar}) with a crisp, clean echo — avoid adding a full vowel.`
          : "Give the resting letter a subtle, light bounce without adding a fatha.",
      });
      return;
    }

    // 3. Silent letter explicitly marked by Uthmani rounded zero \u06DF (e.g. أُو۟لَـٰٓئِكَ, آمَنُوا۟) or \u06E0
    if (word.includes("\u06DF") || word.includes("\u06E0")) {
      const isWaw = word.includes("و\u06DF") || word.includes("و\u06E0");
      hotspots.push({
        wordIndex: pos,
        type: "silent",
        rule: isWaw ? "Silent Waw (Marked ۟)" : "Silent Alif (Marked ۟)",
        tip: isWaw
          ? "The small open circle (۟) indicates the written waw is silent — glide directly to the next letter."
          : "The small circle (۟) marks a written spelling alif that is not pronounced when reciting.",
      });
      return;
    }

    // 4. Ghunnah Mushaddadah (doubled نّ or مّ — skip joining initial shaddah in idgham-less cases)
    if (word.includes("ن\u0651") || word.includes("م\u0651")) {
      hotspots.push({
        wordIndex: pos,
        type: "ghunnah",
        rule: "Ghunnah Mushaddadah (2 counts)",
        tip: "Hold the doubled noon or meem gently in the nasal passage for 2 full counts.",
      });
    }
  });

  // Keep it restrained: max ~40% of words in long verses, prioritizing madd & qalqalah & silent
  if (hotspots.length > 5 && words.length > 8) {
    const priority = { madd: 1, qalqalah: 2, silent: 3, ghunnah: 4 };
    const limit = Math.max(4, Math.ceil(words.length * 0.35));
    return [...hotspots]
      .sort((a, b) => priority[a.type] - priority[b.type])
      .slice(0, limit)
      .sort((a, b) => a.wordIndex - b.wordIndex);
  }
  return hotspots;
}

export function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  if (Number.isNaN(diffMs) || diffMs < 60_000) return "Just now";
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days === 1) return "Yesterday";
  return `${days}d ago`;
}

export function slugify(input: string): string {
  const base = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 36);
  const rand = Math.random().toString(36).slice(2, 6);
  return `${base || "thread"}-${rand}`;
}
