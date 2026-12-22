import type { TajweedHotspot, VerseTimestamp } from "@/lib/quran-types";

export type { VerseTimestamp };
export type ThemeMode = "daylight" | "paper" | "sepia" | "navy" | "emerald" | "oled";
export type ScriptMode = "uthmani" | "indopak";
export type QiraatMode = "hafs" | "warsh";
export type TajweedMode = "off" | "hotspots" | "full";
export type ReadingMode = "study" | "mushaf";
export type BlurMode = "off" | "words" | "verses" | "first-letter" | "endings" | "random";
export type PrayerKey =
  | "fajr"
  | "dhuhr"
  | "asr"
  | "maghrib"
  | "isha"
  | "sunnah"
  | "witr"
  | "tahajjud";
export type EchoMultiplier = 0 | 1 | 1.5;

export interface SurahDTO {
  id: number;
  nameArabic: string;
  nameTranslit: string;
  nameEnglish: string;
  revelationPlace: string;
  totalVerses: number;
  seededVersesCount: number;
  isComplete: boolean;
  bismillahPre: boolean;
  juzStart: number;
  pageStart: number;
  pageEnd: number;
  summary: string;
  estimatedPackKb: number;
}

export interface VerseWordDTO {
  id: number;
  verseKey: string;
  position: number;
  textUthmani: string;
  textIndopak: string;
  transliteration: string;
  meaningEn: string;
  rootArabic: string | null;
  rootLatin: string | null;
  rootMeaning: string | null;
  rootFrequency: number | null;
  lemma: string | null;
  pos: string | null;
  verbForm: string | null;
  lineNumber: number;
  audioUrl: string;
}

export interface RootDTO {
  rootArabic: string;
  rootLatin: string;
  rootMeaning: string;
  frequency: number;
  verseCount: number;
  sampleWord: string;
  sampleVerseKey: string;
  sampleKeys: string[];
}

export interface MutashabihatDTO {
  id: number;
  workspaceId?: string | null;
  sourceVerseKey: string;
  targetVerseKey: string;
  similarityLabel: string;
  sourceHighlight: string;
  targetHighlight: string;
  sourceHighlightEn: string;
  targetHighlightEn: string;
  contextNote: string;
  memoryCue: string;
  sourceVerse?: {
    verseKey: string;
    surahId: number;
    surahName: string;
    textUthmani: string;
    textIndopak: string;
    translationEn: string;
  };
  targetVerse?: {
    verseKey: string;
    surahId: number;
    surahName: string;
    textUthmani: string;
    textIndopak: string;
    translationEn: string;
  };
}

export interface VerseDTO {
  id: number;
  verseKey: string;
  surahId: number;
  ayahNumber: number;
  juz: number;
  pageNumber: number;
  lineStart: number;
  lineEnd: number;
  textUthmani: string;
  textIndopak: string;
  textWarsh: string;
  tajweedText: string;
  translationEn: string;
  transliteration: string;
  durationSec: number;
  hizbQuarter: number;
  ruku: number;
  sajdah: string;
  tafsirIbnKathir: string;
  tafsirJalalayn: string;
  tafsirAsSadi: string;
  tafsirThirdSource: string;
  tajweedHotspots: TajweedHotspot[];
  words: VerseWordDTO[];
  mutashabihat: MutashabihatDTO[];
}

export interface RemindersConfig {
  dailyWird: boolean;
  nightlyMulk: boolean;
  fridayKahf: boolean;
  time: string;
}

export interface PreferencesDTO {
  workspaceId: string;
  theme: ThemeMode;
  script: ScriptMode;
  qiraat: QiraatMode;
  readingMode: ReadingMode;
  arabicScale: number;
  translationScale: number;
  showTranslation: boolean;
  translationEdition: string;
  secondTranslationEdition: string;
  /** Which tafsir opens first. Can still be switched per verse. */
  tafsirScholar: TafsirScholar;
  showTransliteration: boolean;
  showWbw: boolean;
  tajweedHotspots: boolean;
  tajweedMode: TajweedMode;
  rtlPages: boolean;
  spreadMode: boolean;
  /** Show two Mushaf pages side by side on wide landscape screens. */
  spreadAuto: boolean;
  fitPageMode: boolean;
  reciter: string;
  echoPauseMultiplier: number;
  lastReadSurahId: number;
  lastReadVerseKey: string;
  lastReadPage: number;
  lastReadScrollY: number;
  ribbonPage: number;
  ribbonVerseKey: string;
  prayerCity: string;
  prayerCountry: string;
  prayerMethod: number;
  remindersJson: RemindersConfig;
  lastResetDate: string;
  lastReadAt: string;
}

export interface SalahSlotDTO {
  id: number;
  prayer: PrayerKey;
  rakah: number;
  label: string;
  surahId: number;
  surahName?: string;
  surahArabic?: string;
  startVerseKey: string;
  endVerseKey: string;
  transitionCue: string;
  recitedToday: boolean;
  recitedDate?: string;
  openingArabic?: string;
  openingTranslation?: string;
  closingArabic?: string;
  previewVerses?: Array<{
    verseKey: string;
    textUthmani: string;
    textIndopak: string;
    translationEn: string;
  }>;
}

export interface HifzRangeDTO {
  id: number;
  title: string;
  surahId: number;
  surahName?: string;
  surahArabic?: string;
  startVerseKey: string;
  endVerseKey: string;
  verseRepeat: number;
  blockRepeat: number;
  echoMultiplier: number;
  confidence: "new" | "building" | "solid";
  sessionsCompleted: number;
  srsStage: "sabaq" | "sabqi" | "manzil";
  easeFactor: number;
  intervalDays: number;
  nextReviewDate: string;
  lastPracticedAt: string;
}

export interface WirdDTO {
  id: number;
  title: string;
  schedule: "daily" | "nightly" | "friday";
  targetCount: number;
  currentCount: number;
  unit: string;
  linkedSurahId: number | null;
  linkedVerseKey: string | null;
  isActive: boolean;
  lastCompletedDate: string | null;
}

export interface VocabItemDTO {
  id: number;
  rootArabic: string;
  rootLatin: string;
  rootMeaning: string;
  rootFrequency: number;
  sampleWordUthmani: string;
  sampleTranslit: string;
  sampleMeaningEn: string;
  sourceVerseKey: string;
  mastery: "learning" | "reviewing" | "mastered";
  reviewCount: number;
  notes: string;
  createdAt: string;
}

export interface ThreadItemDTO {
  id: number;
  threadId: number;
  verseKey: string;
  note: string;
  sortOrder: number;
  verse?: {
    verseKey: string;
    surahId: number;
    surahName: string;
    textUthmani: string;
    textIndopak: string;
    translationEn: string;
  };
}

export interface ThreadDTO {
  id: number;
  title: string;
  description: string;
  shareSlug: string;
  isPublic: boolean;
  tag: string;
  createdAt: string;
  updatedAt: string;
  items: ThreadItemDTO[];
}

export interface BookmarkDTO {
  id: number;
  verseKey: string;
  label: string;
  createdAt: string;
  verse?: {
    verseKey: string;
    surahId: number;
    surahName: string;
    textUthmani: string;
    translationEn: string;
    pageNumber: number;
  };
}

export interface UserNoteDTO {
  id: number;
  verseKey: string;
  note: string;
  updatedAt: string;
}

export interface HydratedNoteDTO extends UserNoteDTO {
  verse?: {
    verseKey: string;
    surahId: number;
    surahName: string;
    textUthmani: string;
    translationEn: string;
    pageNumber: number;
  };
}

export interface MistakeMarkerDTO {
  id: number;
  verseKey: string;
  wordPosition: number;
  wordText: string;
  severity: "amber" | "red";
  note: string;
  createdAt: string;
}

export interface KhatamPlanDTO {
  workspaceId: string;
  title: string;
  targetDays: number;
  startDate: string;
  currentPage: number;
  perPrayerMode: boolean;
  isActive: boolean;
}

export interface ReadingLogDTO {
  date: string;
  versesRead: number;
  pagesRead: number;
  minutesRead: number;
}

export type RecitationMode = "follow" | "hidden" | "test";

/** One AI-recitation practice session. Stats only: no audio and no transcript is ever stored. */
export interface RecitationSessionDTO {
  id: string;
  surah: number;
  fromAyah: number;
  toAyah: number;
  mode: RecitationMode;
  strictness: "gentle" | "standard" | "strict";
  startedAt: string;
  durationSec: number;
  totalWords: number;
  /** words the engine heard correctly, in order */
  recognizedWords: number;
  mistakeCount: number;
  completedAyahs: number;
  /** 0..1, null if nothing was recited */
  accuracy: number | null;
  mistakes: { ayah: number; word: number; kind: "wrong" | "omitted" | "added" | "skipped"; expected?: string }[];
}

export interface MoodPathwayDTO {
  id: number;
  slug: string;
  title: string;
  subtitle: string;
  arabicLabel: string;
  icon: string;
  accent: string;
  verseKeys: string[];
  reflectionPrompt: string;
  sortOrder: number;
}

export interface OfflinePackDTO {
  surahId: number;
  includeAudio: boolean;
  sizeKb: number;
  downloadedAt: string;
}

export interface ReciterInfo {
  id: string;
  name: string;
  shortName: string;
  arabicName: string;
  style: string;
  origin: string;
  qiraat: QiraatMode;
  kind: "murattal" | "mujawwad" | "muallim";
  qdcId?: number;
  surahAudioPrefix: string;
  surahAudioPad: boolean;
  supportsAyahAudio: boolean;
}

export const TRANSLATION_EDITIONS = [
  { id: "sahih", name: "Sahih International", lang: "English", cdn: "", code: "en" },
  { id: "eng-mustafakhattaba", name: "The Clear Quran (Khattab)", lang: "English", cdn: "eng-mustafakhattaba", code: "en" },
  { id: "eng-mohammedmarmadu", name: "Pickthall", lang: "English", cdn: "eng-mohammedmarmadu", code: "en" },
  { id: "eng-abdullahyusufal", name: "Yusuf Ali", lang: "English", cdn: "eng-abdullahyusufal", code: "en" },
  { id: "hau-abubakarmahmoud", name: "Hausa (Abubakar Gumi)", lang: "Hausa", cdn: "hau-abubakarmahmoud", code: "ha" },
  { id: "yor-shaykhaburahima", name: "Yorùbá (Abu Rahimah)", lang: "Yoruba", cdn: "yor-shaykhaburahima", code: "yo" },
  { id: "fra-muhammadhamidul", name: "French (Hamidullah)", lang: "French", cdn: "fra-muhammadhamidul", code: "fr" },
  { id: "urd-fatehmuhammadja", name: "Urdu (Jalandhry)", lang: "Urdu", cdn: "urd-fatehmuhammadja", code: "ur" },
  { id: "ind-indonesianislam", name: "Indonesian (Ministry)", lang: "Indonesian", cdn: "ind-indonesianislam", code: "id" },
  { id: "amh-muhammedsadiqan", name: "Amharic (Sadiq & Sani Habib)", lang: "Amharic", cdn: "amh-muhammedsadiqan", code: "am" },
  { id: "ben-muhiuddinkhan", name: "Bengali (Muhiuddin Khan)", lang: "Bengali", cdn: "ben-muhiuddinkhan", code: "bn" },
  { id: "bos-besimkorkut", name: "Bosnian (Besim Korkut)", lang: "Bosnian", cdn: "bos-besimkorkut", code: "bs" },
  { id: "deu-frankbubenheima", name: "German (Bubenheim & Elyas)", lang: "German", cdn: "deu-frankbubenheima", code: "de" },
  { id: "fas-mohammadmahdifo", name: "Persian (Fooladvand)", lang: "Persian", cdn: "fas-mohammadmahdifo", code: "fa" },
  { id: "ful-rowadtranslatio", name: "Fulah (Rowad Center)", lang: "Fulah", cdn: "ful-rowadtranslatio", code: "ff" },
  { id: "hau-abubakarmahmood", name: "Hausa (Abubakar Mahmood Jummi)", lang: "Hausa", cdn: "hau-abubakarmahmood", code: "ha" },
  { id: "ita-hamzarobertopic", name: "Italian (Piccardo)", lang: "Italian", cdn: "ita-hamzarobertopic", code: "it" },
  { id: "msa-abdullahmuhamma", name: "Malay (Basmeih)", lang: "Malay", cdn: "msa-abdullahmuhamma", code: "ms" },
  { id: "nld-sofianssiregar", name: "Dutch (Siregar)", lang: "Dutch", cdn: "nld-sofianssiregar", code: "nl" },
  { id: "por-samirelhayek", name: "Portuguese (El Hayek)", lang: "Portuguese", cdn: "por-samirelhayek", code: "pt" },
  { id: "rus-elmirkuliev", name: "Russian (Kuliev)", lang: "Russian", cdn: "rus-elmirkuliev", code: "ru" },
  { id: "som-abdullahhasanja", name: "Somali (Abdullah Hasan Jacob)", lang: "Somali", cdn: "som-abdullahhasanja", code: "so" },
  { id: "spa-juliocortes", name: "Spanish (Julio Cortes)", lang: "Spanish", cdn: "spa-juliocortes", code: "es" },
  { id: "sqi-hassannahi", name: "Albanian (Hassan Nahi)", lang: "Albanian", cdn: "sqi-hassannahi", code: "sq" },
  { id: "swa-alimuhsinalbarw", name: "Swahili (Al-Barwani)", lang: "Swahili", cdn: "swa-alimuhsinalbarw", code: "sw" },
  { id: "tam-abdulhameedbaqa", name: "Tamil (Baqavi)", lang: "Tamil", cdn: "tam-abdulhameedbaqa", code: "ta" },
  { id: "tur-diyanetvakfi", name: "Turkish (Diyanet Vakfi)", lang: "Turkish", cdn: "tur-diyanetvakfi", code: "tr" },
] as const;

const RTL_CODES = new Set(["ur", "fa", "ar", "ps", "ug", "ku"]);
/** Text direction for a translation edition's language code. */
export const translationDir = (code: string | undefined): "rtl" | "ltr" => (code && RTL_CODES.has(code) ? "rtl" : "ltr");
export type TafsirScholar = "ibnKathir" | "jalalayn" | "asSadi";

export const RECITERS: ReciterInfo[] = [
  // Hafs Murattal (Synced word-level timestamps)
  {
    id: "Alafasy_128kbps",
    name: "Mishary Rashid Al-Afasy",
    shortName: "Al-Afasy",
    arabicName: "مشاري العفاسي",
    style: "Murattal · Clear & Melodic",
    origin: "Kuwait",
    qiraat: "hafs",
    kind: "murattal",
    qdcId: 7,
    surahAudioPrefix: "https://download.quranicaudio.com/qdc/mishari_al_afasy/murattal/",
    surahAudioPad: false,
    supportsAyahAudio: true,
  },
  {
    id: "Husary_128kbps",
    name: "Mahmoud Khalil Al-Husary",
    shortName: "Al-Husary",
    arabicName: "محمود خليل الحصري",
    style: "Murattal · Tajweed Standard",
    origin: "Egypt",
    qiraat: "hafs",
    kind: "murattal",
    qdcId: 6,
    surahAudioPrefix: "https://download.quranicaudio.com/qdc/khalil_al_husary/murattal/",
    surahAudioPad: false,
    supportsAyahAudio: true,
  },
  {
    id: "Husary_Muallim_128kbps",
    name: "Al-Husary (Mu'allim)",
    shortName: "Husary Mu'allim",
    arabicName: "الحصري المعلم",
    style: "Teacher · Ideal for Hifz",
    origin: "Egypt",
    qiraat: "hafs",
    kind: "muallim",
    qdcId: 12,
    surahAudioPrefix: "https://download.quranicaudio.com/qdc/khalil_al_husary/muallim/",
    surahAudioPad: false,
    supportsAyahAudio: true,
  },
  {
    id: "Abdul_Basit_Murattal_192kbps",
    name: "AbdulBaset AbdulSamad",
    shortName: "AbdulBaset",
    arabicName: "عبد الباسط عبد الصمد",
    style: "Murattal · Iconic Classic",
    origin: "Egypt",
    qiraat: "hafs",
    kind: "murattal",
    qdcId: 2,
    surahAudioPrefix: "https://download.quranicaudio.com/qdc/abdul_baset/murattal/",
    surahAudioPad: false,
    supportsAyahAudio: true,
  },
  {
    id: "Abdurrahmaan_As-Sudais_192kbps",
    name: "Abdur-Rahman As-Sudais",
    shortName: "As-Sudais",
    arabicName: "عبد الرحمن السديس",
    style: "Murattal · Masjid al-Haram",
    origin: "Makkah",
    qiraat: "hafs",
    kind: "murattal",
    qdcId: 3,
    surahAudioPrefix: "https://download.quranicaudio.com/qdc/abdurrahmaan_as_sudais/murattal/",
    surahAudioPad: false,
    supportsAyahAudio: true,
  },
  {
    id: "Abu_Bakr_Ash-Shaatree_128kbps",
    name: "Abu Bakr Ash-Shatri",
    shortName: "Ash-Shatri",
    arabicName: "أبو بكر الشاطري",
    style: "Murattal · Calm & Measured",
    origin: "Saudi Arabia",
    qiraat: "hafs",
    kind: "murattal",
    qdcId: 4,
    surahAudioPrefix: "https://download.quranicaudio.com/qdc/abu_bakr_shatri/murattal/",
    surahAudioPad: false,
    supportsAyahAudio: true,
  },
  {
    id: "Minshawy_Murattal_128kbps",
    name: "Mohamed Siddiq Al-Minshawi",
    shortName: "Al-Minshawi",
    arabicName: "محمد صديق المنشاوي",
    style: "Murattal · Warm & Reflective",
    origin: "Egypt",
    qiraat: "hafs",
    kind: "murattal",
    qdcId: 9,
    surahAudioPrefix: "https://download.quranicaudio.com/qdc/siddiq_minshawi/murattal/",
    surahAudioPad: false,
    supportsAyahAudio: true,
  },
  {
    id: "Saood_ash-Shuraym_128kbps",
    name: "Sa'ud Ash-Shuraym",
    shortName: "Ash-Shuraym",
    arabicName: "سعود الشريم",
    style: "Murattal · Masjid al-Haram",
    origin: "Makkah",
    qiraat: "hafs",
    kind: "murattal",
    qdcId: 10,
    surahAudioPrefix: "https://download.quranicaudio.com/qdc/saud_ash-shuraym/murattal/",
    surahAudioPad: true,
    supportsAyahAudio: true,
  },
  {
    id: "Hani_Rifai_192kbps",
    name: "Hani Ar-Rifai",
    shortName: "Hani Ar-Rifai",
    arabicName: "هاني الرفاعي",
    style: "Murattal · Deep & Heartfelt",
    origin: "Saudi Arabia",
    qiraat: "hafs",
    kind: "murattal",
    qdcId: 5,
    surahAudioPrefix: "https://download.quranicaudio.com/qdc/hani_ar_rifai/murattal/",
    surahAudioPad: false,
    supportsAyahAudio: true,
  },
  {
    id: "MaherAlMuaiqly128kbps",
    name: "Maher Al-Muaiqly",
    shortName: "Al-Muaiqly",
    arabicName: "ماهر المعيقلي",
    style: "Murattal · Masjid al-Haram",
    origin: "Makkah",
    qiraat: "hafs",
    kind: "murattal",
    surahAudioPrefix: "https://download.quranicaudio.com/quran/maher_256/",
    surahAudioPad: true,
    supportsAyahAudio: true,
  },
  {
    id: "Yasser_Ad-Dussary_128kbps",
    name: "Yasser Ad-Dosari",
    shortName: "Ad-Dosari",
    arabicName: "ياسر الدوسري",
    style: "Murattal · Masjid al-Haram",
    origin: "Makkah",
    qiraat: "hafs",
    kind: "murattal",
    surahAudioPrefix: "https://download.quranicaudio.com/quran/yasser_ad-dussary/",
    surahAudioPad: true,
    supportsAyahAudio: true,
  },
  {
    id: "Ghamadi_40kbps",
    name: "Sa'ad Al-Ghamdi",
    shortName: "Al-Ghamdi",
    arabicName: "سعد الغامدي",
    style: "Murattal · Serene & Steady",
    origin: "Saudi Arabia",
    qiraat: "hafs",
    kind: "murattal",
    surahAudioPrefix: "https://download.quranicaudio.com/quran/sa3d_al-ghaamidi/complete/",
    surahAudioPad: true,
    supportsAyahAudio: true,
  },
  // Mujawwad Recitations (Feature #37)
  {
    id: "Abdul_Basit_Mujawwad_128kbps",
    name: "AbdulBaset (Mujawwad)",
    shortName: "AbdulBaset Muj.",
    arabicName: "عبد الباسط مجود",
    style: "Mujawwad · Melodic Mastery",
    origin: "Egypt",
    qiraat: "hafs",
    kind: "mujawwad",
    qdcId: 1,
    surahAudioPrefix: "https://download.quranicaudio.com/qdc/abdul_baset/mujawwad/",
    surahAudioPad: false,
    supportsAyahAudio: true,
  },
  {
    id: "Minshawy_Mujawwad_192kbps",
    name: "Al-Minshawi (Mujawwad)",
    shortName: "Minshawi Muj.",
    arabicName: "المنشاوي مجود",
    style: "Mujawwad · Soulful Slow",
    origin: "Egypt",
    qiraat: "hafs",
    kind: "mujawwad",
    surahAudioPrefix: "https://server10.mp3quran.net/minsh/Almusshaf-Al-Mojawwad/",
    surahAudioPad: true,
    supportsAyahAudio: true,
  },
  // Full-surah recording; per-ayah audio and timestamps are not available.
  {
    id: "muhammad_al_luhaidan",
    name: "Muhammad Al-Luhaidan",
    shortName: "Al-Luhaidan",
    arabicName: "محمد اللحيدان",
    style: "Murattal · Full Surah",
    origin: "Saudi Arabia",
    qiraat: "hafs",
    kind: "murattal",
    surahAudioPrefix: "https://server8.mp3quran.net/lhdan/",
    surahAudioPad: true,
    supportsAyahAudio: false,
  },
  // Warsh 'an Nafi' Reciters (Feature #32 — Nigeria, West & North Africa)
  {
    id: "warsh_husary",
    name: "Al-Husary (Warsh 'an Nafi')",
    shortName: "Husary Warsh",
    arabicName: "الحصري ورش",
    style: "Warsh · Murattal Classic",
    origin: "Egypt",
    qiraat: "warsh",
    kind: "murattal",
    surahAudioPrefix: "https://cdn.mp3quran.net/audio/mahmoud-husary/r3/",
    surahAudioPad: true,
    supportsAyahAudio: false,
  },
  {
    id: "warsh_koshi",
    name: "Aloyoon Al-Koshi (Warsh)",
    shortName: "Al-Koshi Warsh",
    arabicName: "العيون الكوشي",
    style: "Warsh · Moroccan Melodic",
    origin: "Morocco",
    qiraat: "warsh",
    kind: "murattal",
    surahAudioPrefix: "https://cdn.mp3quran.net/audio/laayoun-kouchi/r1/",
    surahAudioPad: true,
    supportsAyahAudio: false,
  },
  {
    id: "warsh_aldosari",
    name: "Ibrahim Al-Dosari (Warsh)",
    shortName: "I. Al-Dosari",
    arabicName: "إبراهيم الدوسري",
    style: "Warsh · Clear Murattal",
    origin: "Saudi Arabia",
    qiraat: "warsh",
    kind: "murattal",
    surahAudioPrefix: "https://cdn.mp3quran.net/audio/ibrahim-dosari/r1/",
    surahAudioPad: true,
    supportsAyahAudio: false,
  },
  {
    id: "warsh_yassen",
    name: "Al-Qari Yassen (Warsh)",
    shortName: "Yassen Warsh",
    arabicName: "القارئ ياسين",
    style: "Warsh · Calm & Gentle",
    origin: "Algeria",
    qiraat: "warsh",
    kind: "murattal",
    surahAudioPrefix: "https://cdn.mp3quran.net/audio/yassen-jazairi/r1/",
    surahAudioPad: true,
    supportsAyahAudio: false,
  },
];

export function getReciter(id: string): ReciterInfo {
  return RECITERS.find((r) => r.id === id) ?? RECITERS[0];
}

export function getSurahAudioUrl(surahId: number, reciterId = "Alafasy_128kbps"): string {
  const r = getReciter(reciterId);
  const num = r.surahAudioPad ? String(surahId).padStart(3, "0") : String(surahId);
  return `${r.surahAudioPrefix}${num}.mp3`;
}

export const JUZ_META: Array<{
  juz: number;
  name: string;
  arabic: string;
  startKey: string;
  startPage: number;
  endPage: number;
  startSurah: number;
}> = [
  { juz: 1, name: "Alif-Lam-Meem", arabic: "آلم", startKey: "1:1", startPage: 1, endPage: 21, startSurah: 1 },
  { juz: 2, name: "Sayaqool", arabic: "سيقول", startKey: "2:142", startPage: 22, endPage: 41, startSurah: 2 },
  { juz: 3, name: "Tilkal-Rusul", arabic: "تلك الرسل", startKey: "2:253", startPage: 42, endPage: 61, startSurah: 2 },
  { juz: 4, name: "Lan Tanaloo", arabic: "لن تنالوا", startKey: "3:93", startPage: 62, endPage: 81, startSurah: 3 },
  { juz: 5, name: "Wal-Muhsanat", arabic: "والمحصنات", startKey: "4:24", startPage: 82, endPage: 101, startSurah: 4 },
  { juz: 6, name: "La Yuhibbullah", arabic: "لا يحب الله", startKey: "4:148", startPage: 102, endPage: 120, startSurah: 4 },
  { juz: 7, name: "Wa Idha Sami'oo", arabic: "وإذا سمعوا", startKey: "5:82", startPage: 121, endPage: 141, startSurah: 5 },
  { juz: 8, name: "Wa Law Annana", arabic: "ولو أننا", startKey: "6:111", startPage: 142, endPage: 161, startSurah: 6 },
  { juz: 9, name: "Qalal-Mala'u", arabic: "قال الملأ", startKey: "7:88", startPage: 162, endPage: 181, startSurah: 7 },
  { juz: 10, name: "Wa A'lamoo", arabic: "واعلموا", startKey: "8:41", startPage: 182, endPage: 200, startSurah: 8 },
  { juz: 11, name: "Ya'tadhiroon", arabic: "يعتذرون", startKey: "9:93", startPage: 201, endPage: 221, startSurah: 9 },
  { juz: 12, name: "Wa Ma Min Dabbah", arabic: "وما من دابة", startKey: "11:6", startPage: 222, endPage: 241, startSurah: 11 },
  { juz: 13, name: "Wa Ma Ubarri'u", arabic: "وما أبرئ", startKey: "12:53", startPage: 242, endPage: 261, startSurah: 12 },
  { juz: 14, name: "Rubama", arabic: "ربما", startKey: "15:1", startPage: 262, endPage: 281, startSurah: 15 },
  { juz: 15, name: "Subhanalladhi", arabic: "سبحان الذي", startKey: "17:1", startPage: 282, endPage: 301, startSurah: 17 },
  { juz: 16, name: "Qala Alam", arabic: "قال ألم", startKey: "18:75", startPage: 302, endPage: 321, startSurah: 18 },
  { juz: 17, name: "Iqtaraba", arabic: "اقترب", startKey: "21:1", startPage: 322, endPage: 341, startSurah: 21 },
  { juz: 18, name: "Qad Aflaha", arabic: "قد أفلح", startKey: "23:1", startPage: 342, endPage: 361, startSurah: 23 },
  { juz: 19, name: "Wa Qalalladhina", arabic: "وقال الذين", startKey: "25:21", startPage: 362, endPage: 381, startSurah: 25 },
  { juz: 20, name: "Amman Khalaqa", arabic: "أمن خلق", startKey: "27:56", startPage: 382, endPage: 401, startSurah: 27 },
  { juz: 21, name: "Utlu Ma Oohiya", arabic: "اتل ما أوحي", startKey: "29:46", startPage: 402, endPage: 421, startSurah: 29 },
  { juz: 22, name: "Wa Man Yaqnut", arabic: "ومن يقنت", startKey: "33:31", startPage: 422, endPage: 441, startSurah: 33 },
  { juz: 23, name: "Wa Mali", arabic: "وما لي", startKey: "36:28", startPage: 442, endPage: 461, startSurah: 36 },
  { juz: 24, name: "Faman Azlamu", arabic: "فمن أظلم", startKey: "39:32", startPage: 462, endPage: 481, startSurah: 39 },
  { juz: 25, name: "Ilayhi Yuraddu", arabic: "إليه يرد", startKey: "41:47", startPage: 482, endPage: 501, startSurah: 41 },
  { juz: 26, name: "Ha-Meem", arabic: "حم", startKey: "46:1", startPage: 502, endPage: 521, startSurah: 46 },
  { juz: 27, name: "Qala Fama Khatbukum", arabic: "قال فما خطبكم", startKey: "51:31", startPage: 522, endPage: 541, startSurah: 51 },
  { juz: 28, name: "Qad Sami'allah", arabic: "قد سمع الله", startKey: "58:1", startPage: 542, endPage: 561, startSurah: 58 },
  { juz: 29, name: "Tabarakalladhi", arabic: "تبارك الذي", startKey: "67:1", startPage: 562, endPage: 581, startSurah: 67 },
  { juz: 30, name: "'Amma Yatasa'aloon", arabic: "عم يتساءلون", startKey: "78:1", startPage: 582, endPage: 604, startSurah: 78 },
];

export const PRAYERS: Array<{
  key: PrayerKey;
  name: string;
  arabic: string;
  window: string;
  recitationStyle: string;
  optional?: boolean;
}> = [
  { key: "fajr", name: "Fajr", arabic: "الفجر", window: "Dawn", recitationStyle: "Recited aloud · Longer & reflective" },
  { key: "dhuhr", name: "Dhuhr", arabic: "الظهر", window: "Midday", recitationStyle: "Quiet recitation · Steady review" },
  { key: "asr", name: "Asr", arabic: "العصر", window: "Afternoon", recitationStyle: "Quiet recitation · Focused anchor" },
  { key: "maghrib", name: "Maghrib", arabic: "المغرب", window: "Sunset", recitationStyle: "Recited aloud · Crisp short Surahs" },
  { key: "isha", name: "Isha", arabic: "العشاء", window: "Night", recitationStyle: "Recited aloud · New Hifz consolidation" },
  { key: "sunnah", name: "Sunnah", arabic: "السنن", window: "Voluntary", recitationStyle: "Al-Kafirun & Al-Ikhlas or review", optional: true },
  { key: "witr", name: "Witr", arabic: "الوتر", window: "Night close", recitationStyle: "Al-A'la, Al-Kafirun & Al-Ikhlas", optional: true },
  { key: "tahajjud", name: "Tahajjud", arabic: "التهجد", window: "Pre-dawn", recitationStyle: "Quiet night prayer · Long passages", optional: true },
];

export const SURAH_ALIASES: Record<string, number[]> = {
  yaseen: [36],
  yasin: [36],
  baqara: [2],
  bakara: [2],
  fatiha: [1],
  fateha: [1],
  kahf: [18],
  cave: [18],
  mulk: [67],
  tabarak: [67],
  iklas: [112],
  ikhlas: [112],
  qulhuwallah: [112],
  kursi: [2],
  rahman: [55],
  waqia: [56],
  waqiah: [56],
  muzzammil: [73],
  muzammil: [73],
  doha: [93],
  duha: [93],
  inshirah: [94],
  sharh: [94],
  alamnashrah: [94],
  nas: [114],
  naas: [114],
  falaq: [113],
  kafirun: [109],
  kausar: [108],
  kawthar: [108],
  imran: [3],
  aalimran: [3],
  aliimran: [3],
  nisa: [4],
  maryam: [19],
  mariam: [19],
  yusuf: [12],
  yousuf: [12],
  ibrahim: [14],
  taha: [20],
  taahaa: [20],
  noor: [24],
  nur: [24],
  sajdah: [32],
  sajda: [32],
  jummah: [62],
  jumuah: [62],
  jumah: [62],
};

export const TAJWEED_META: Record<
  TajweedHotspot["type"],
  { label: string; short: string; counts: string; description: string }
> = {
  madd: { label: "Mandatory Elongation", short: "Madd", counts: "4–6 counts", description: "Hold the vowel longer before hamzah or shaddah." },
  qalqalah: { label: "Subtle Qalqalah", short: "Qalqalah", counts: "Light bounce", description: "Give ق ط ب ج د a crisp echoing release on sukoon." },
  silent: { label: "Silent / Skipped Letter", short: "Silent", counts: "Unpronounced", description: "Written in script but glided straight past." },
  ghunnah: { label: "Nasal Hold (Ghunnah)", short: "Ghunnah", counts: "2 counts", description: "Rest gently through the nose on doubled نّ or مّ." },
};

export function getUpcomingPrayer(date: Date = new Date()): PrayerKey {
  const hour = date.getHours();
  if (hour < 6) return "fajr";
  if (hour < 13) return "dhuhr";
  if (hour < 16) return "asr";
  if (hour < 19) return "maghrib";
  if (hour < 22) return "isha";
  return "fajr";
}

export function getVerseAudioUrl(verseKey: string, reciter = "Alafasy_128kbps"): string {
  const r = getReciter(reciter);
  const [s, a] = verseKey.split(":").map(Number);
  const ss = String(s || 1).padStart(3, "0");
  const aa = String(a || 1).padStart(3, "0");
  const dir = r.supportsAyahAudio ? r.id : "Alafasy_128kbps";
  return `https://everyayah.com/data/${dir}/${ss}${aa}.mp3`;
}

export function getWordAudioUrl(verseKey: string, position: number): string {
  const [s, a] = verseKey.split(":").map(Number);
  const ss = String(s || 1).padStart(3, "0");
  const aa = String(a || 1).padStart(3, "0");
  const ww = String(position || 1).padStart(3, "0");
  return `https://audio.qurancdn.com/wbw/${ss}_${aa}_${ww}.mp3`;
}

export function formatClock(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export const DEFAULT_PREFERENCES: PreferencesDTO = {
  workspaceId: "default",
  theme: "daylight",
  script: "uthmani",
  qiraat: "hafs",
  readingMode: "study",
  arabicScale: 1.0,
  translationScale: 1.0,
  showTranslation: true,
  translationEdition: "sahih",
  secondTranslationEdition: "",
  tafsirScholar: "ibnKathir",
  showTransliteration: false,
  showWbw: false,
  tajweedHotspots: true,
  tajweedMode: "hotspots",
  rtlPages: true,
  spreadMode: false,
  spreadAuto: true,
  fitPageMode: true,
  reciter: "Alafasy_128kbps",
  echoPauseMultiplier: 1.0,
  lastReadSurahId: 1,
  lastReadVerseKey: "",
  lastReadPage: 1,
  lastReadScrollY: 0,
  ribbonPage: 0,
  ribbonVerseKey: "",
  prayerCity: "",
  prayerCountry: "",
  prayerMethod: 2,
  remindersJson: { dailyWird: false, nightlyMulk: false, fridayKahf: false, time: "21:00" },
  lastResetDate: "",
  lastReadAt: "",
};
