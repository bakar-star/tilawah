import {
  boolean,
  integer,
  jsonb,
  pgTable,
  real,
  serial,
  text,
  timestamp,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";

export interface TajweedHotspot {
  wordIndex: number; // 1-based position in verse
  type: "madd" | "qalqalah" | "silent" | "ghunnah";
  rule: string;
  tip: string;
}

export interface VerseTimestamp {
  verseKey: string;
  fromMs: number;
  toMs: number;
  segments?: Array<[number, number, number]>;
}

export const surahs = pgTable("surahs", {
  id: integer("id").primaryKey(),
  nameArabic: text("name_arabic").notNull(),
  nameTranslit: text("name_translit").notNull(),
  nameEnglish: text("name_english").notNull(),
  revelationPlace: text("revelation_place").notNull(), // 'Makkah' | 'Madinah'
  totalVerses: integer("total_verses").notNull(),
  seededVersesCount: integer("seeded_verses_count").notNull().default(0),
  isComplete: boolean("is_complete").notNull().default(true),
  bismillahPre: boolean("bismillah_pre").notNull().default(true),
  juzStart: integer("juz_start").notNull(),
  pageStart: integer("page_start").notNull(),
  pageEnd: integer("page_end").notNull(),
  summary: text("summary").notNull().default(""),
  estimatedPackKb: integer("estimated_pack_kb").notNull().default(180),
});

export const verses = pgTable(
  "verses",
  {
    id: serial("id").primaryKey(),
    verseKey: text("verse_key").notNull().unique(),
    surahId: integer("surah_id")
      .notNull()
      .references(() => surahs.id, { onDelete: "cascade" }),
    ayahNumber: integer("ayah_number").notNull(),
    juz: integer("juz").notNull(),
    pageNumber: integer("page_number").notNull(),
    lineStart: integer("line_start").notNull().default(1),
    lineEnd: integer("line_end").notNull().default(1),
    textUthmani: text("text_uthmani").notNull(),
    textIndopak: text("text_indopak").notNull(),
    textWarsh: text("text_warsh").notNull().default(""),
    tajweedText: text("tajweed_text").notNull().default(""),
    textClean: text("text_clean").notNull().default(""),
    translationEn: text("translation_en").notNull(),
    transliteration: text("transliteration").notNull().default(""),
    durationSec: real("duration_sec").notNull().default(5),
    hizbQuarter: integer("hizb_quarter").notNull().default(1),
    ruku: integer("ruku").notNull().default(1),
    sajdah: text("sajdah").notNull().default(""), // '' | 'recommended' | 'obligatory'
    tafsirIbnKathir: text("tafsir_ibn_kathir").notNull().default(""),
    tafsirJalalayn: text("tafsir_jalalayn").notNull().default(""),
    tafsirAsSadi: text("tafsir_as_sadi").notNull().default(""),
    tafsirThirdSource: text("tafsir_third_source").notNull().default("Tazkirul Quran"),
    tajweedHotspots: jsonb("tajweed_hotspots")
      .$type<TajweedHotspot[]>()
      .notNull()
      .default([]),
  },
  (table) => [
    index("verses_surah_ayah_idx").on(table.surahId, table.ayahNumber),
    index("verses_page_idx").on(table.pageNumber),
    index("verses_juz_idx").on(table.juz),
  ]
);

export const roots = pgTable(
  "roots",
  {
    rootArabic: text("root_arabic").primaryKey(),
    rootLatin: text("root_latin").notNull().default(""),
    rootMeaning: text("root_meaning").notNull().default(""),
    frequency: integer("frequency").notNull().default(1),
    verseCount: integer("verse_count").notNull().default(1),
    sampleWord: text("sample_word").notNull().default(""),
    sampleVerseKey: text("sample_verse_key").notNull().default("1:1"),
    sampleKeys: jsonb("sample_keys").$type<string[]>().notNull().default([]),
  },
  (table) => [index("roots_freq_idx").on(table.frequency)]
);

export const verseWords = pgTable(
  "verse_words",
  {
    id: serial("id").primaryKey(),
    verseKey: text("verse_key")
      .notNull()
      .references(() => verses.verseKey, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    textUthmani: text("text_uthmani").notNull(),
    textIndopak: text("text_indopak").notNull(),
    transliteration: text("transliteration").notNull().default(""),
    meaningEn: text("meaning_en").notNull().default(""),
    rootArabic: text("root_arabic"),
    rootLatin: text("root_latin"),
    rootMeaning: text("root_meaning"),
    rootFrequency: integer("root_frequency"),
    lemma: text("lemma"),
    pos: text("pos"), // 'N' | 'V' | 'P'
    verbForm: text("verb_form"),
    lineNumber: integer("line_number").notNull().default(1),
    audioUrl: text("audio_url").notNull(),
  },
  (table) => [
    uniqueIndex("verse_words_key_pos_idx").on(table.verseKey, table.position),
    index("verse_words_root_idx").on(table.rootArabic),
    index("verse_words_root_latin_idx").on(table.rootLatin),
  ]
);

export const recitationCache = pgTable(
  "recitation_cache",
  {
    id: serial("id").primaryKey(),
    reciterId: text("reciter_id").notNull(),
    surahId: integer("surah_id").notNull(),
    audioUrl: text("audio_url").notNull(),
    timestamps: jsonb("timestamps")
      .$type<VerseTimestamp[]>()
      .notNull()
      .default([]),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("recitation_cache_reciter_surah_idx").on(
      table.reciterId,
      table.surahId
    ),
  ]
);

export const translationsCache = pgTable(
  "translations_cache",
  {
    id: serial("id").primaryKey(),
    edition: text("edition").notNull(),
    surahId: integer("surah_id").notNull(),
    versesMap: jsonb("verses_map").$type<Record<string, string>>().notNull().default({}),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("translations_cache_ed_surah_idx").on(table.edition, table.surahId),
  ]
);

export const surahInfoCache = pgTable("surah_info_cache", {
  surahId: integer("surah_id").primaryKey(),
  shortText: text("short_text").notNull().default(""),
  fullText: text("full_text").notNull().default(""),
  source: text("source").notNull().default(""),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const mutashabihat = pgTable(
  "mutashabihat",
  {
    id: serial("id").primaryKey(),
    workspaceId: text("workspace_id"), // null = global curated pair
    sourceVerseKey: text("source_verse_key")
      .notNull()
      .references(() => verses.verseKey, { onDelete: "cascade" }),
    targetVerseKey: text("target_verse_key")
      .notNull()
      .references(() => verses.verseKey, { onDelete: "cascade" }),
    similarityLabel: text("similarity_label").notNull(),
    sourceHighlight: text("source_highlight").notNull(),
    targetHighlight: text("target_highlight").notNull(),
    sourceHighlightEn: text("source_highlight_en").notNull(),
    targetHighlightEn: text("target_highlight_en").notNull(),
    contextNote: text("context_note").notNull(),
    memoryCue: text("memory_cue").notNull(),
  },
  (table) => [
    uniqueIndex("mutashabihat_pair_idx").on(
      table.sourceVerseKey,
      table.targetVerseKey
    ),
  ]
);

export const moodPathways = pgTable("mood_pathways", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  subtitle: text("subtitle").notNull(),
  arabicLabel: text("arabic_label").notNull(),
  icon: text("icon").notNull(),
  accent: text("accent").notNull(),
  verseKeys: jsonb("verse_keys").$type<string[]>().notNull().default([]),
  reflectionPrompt: text("reflection_prompt").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const userPreferences = pgTable("user_preferences", {
  workspaceId: text("workspace_id").primaryKey(),
  theme: text("theme").notNull().default("daylight"), // 'daylight' | 'sepia' | 'oled'
  script: text("script").notNull().default("uthmani"), // 'uthmani' | 'indopak'
  qiraat: text("qiraat").notNull().default("hafs"), // 'hafs' | 'warsh'
  readingMode: text("reading_mode").notNull().default("study"), // 'study' | 'mushaf'
  arabicScale: real("arabic_scale").notNull().default(1.0),
  translationScale: real("translation_scale").notNull().default(1.0),
  showTranslation: boolean("show_translation").notNull().default(true),
  translationEdition: text("translation_edition").notNull().default("sahih"),
  secondTranslationEdition: text("second_translation_edition").notNull().default(""),
  showTransliteration: boolean("show_transliteration").notNull().default(false),
  showWbw: boolean("show_wbw").notNull().default(false),
  tajweedHotspots: boolean("tajweed_hotspots").notNull().default(true),
  tajweedMode: text("tajweed_mode").notNull().default("hotspots"), // 'off' | 'hotspots' | 'full'
  rtlPages: boolean("rtl_pages").notNull().default(true),
  spreadMode: boolean("spread_mode").notNull().default(false),
  fitPageMode: boolean("fit_page_mode").notNull().default(false),
  reciter: text("reciter").notNull().default("Alafasy_128kbps"),
  echoPauseMultiplier: real("echo_pause_multiplier").notNull().default(1.0), // 0 | 1 | 1.5
  lastReadSurahId: integer("last_read_surah_id").notNull().default(67),
  lastReadVerseKey: text("last_read_verse_key").notNull().default("67:1"),
  lastReadPage: integer("last_read_page").notNull().default(562),
  lastReadScrollY: integer("last_read_scroll_y").notNull().default(0),
  ribbonPage: integer("ribbon_page").notNull().default(562),
  ribbonVerseKey: text("ribbon_verse_key").notNull().default("67:1"),
  prayerCity: text("prayer_city").notNull().default(""),
  prayerCountry: text("prayer_country").notNull().default(""),
  prayerMethod: integer("prayer_method").notNull().default(2),
  remindersJson: jsonb("reminders_json")
    .$type<{ dailyWird: boolean; nightlyMulk: boolean; fridayKahf: boolean; time: string }>()
    .notNull()
    .default({ dailyWird: false, nightlyMulk: false, fridayKahf: false, time: "21:00" }),
  lastResetDate: text("last_reset_date").notNull().default(""),
  lastReadAt: timestamp("last_read_at").notNull().defaultNow(),
});

export const salahSlots = pgTable(
  "salah_slots",
  {
    id: serial("id").primaryKey(),
    workspaceId: text("workspace_id").notNull().default("default"),
    prayer: text("prayer").notNull(), // 'fajr'|'dhuhr'|'asr'|'maghrib'|'isha'|'sunnah'|'witr'|'tahajjud'
    rakah: integer("rakah").notNull(), // 1 | 2
    label: text("label").notNull(),
    surahId: integer("surah_id")
      .notNull()
      .references(() => surahs.id, { onDelete: "cascade" }),
    startVerseKey: text("start_verse_key").notNull(),
    endVerseKey: text("end_verse_key").notNull(),
    transitionCue: text("transition_cue").notNull().default(""),
    recitedToday: boolean("recited_today").notNull().default(false),
    recitedDate: text("recited_date").notNull().default(""),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("salah_slots_ws_prayer_rakah_idx").on(
      table.workspaceId,
      table.prayer,
      table.rakah
    ),
  ]
);

export const hifzRanges = pgTable("hifz_ranges", {
  id: serial("id").primaryKey(),
  workspaceId: text("workspace_id").notNull().default("default"),
  title: text("title").notNull(),
  surahId: integer("surah_id")
    .notNull()
    .references(() => surahs.id, { onDelete: "cascade" }),
  startVerseKey: text("start_verse_key").notNull(),
  endVerseKey: text("end_verse_key").notNull(),
  verseRepeat: integer("verse_repeat").notNull().default(3),
  blockRepeat: integer("block_repeat").notNull().default(3),
  echoMultiplier: real("echo_multiplier").notNull().default(1.0),
  confidence: text("confidence").notNull().default("building"), // 'new' | 'building' | 'solid'
  sessionsCompleted: integer("sessions_completed").notNull().default(0),
  // SM-2 Spaced Repetition fields (Sabaq / Sabqi / Manzil)
  srsStage: text("srs_stage").notNull().default("sabaq"), // 'sabaq' | 'sabqi' | 'manzil'
  easeFactor: real("ease_factor").notNull().default(2.5),
  intervalDays: integer("interval_days").notNull().default(1),
  nextReviewDate: text("next_review_date").notNull().default(""),
  lastPracticedAt: timestamp("last_practiced_at").notNull().defaultNow(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const wirds = pgTable("wirds", {
  id: serial("id").primaryKey(),
  workspaceId: text("workspace_id").notNull().default("default"),
  title: text("title").notNull(),
  schedule: text("schedule").notNull().default("daily"), // 'daily' | 'nightly' | 'friday'
  targetCount: integer("target_count").notNull().default(10),
  currentCount: integer("current_count").notNull().default(0),
  unit: text("unit").notNull().default("verses"),
  linkedSurahId: integer("linked_surah_id"),
  linkedVerseKey: text("linked_verse_key"),
  isActive: boolean("is_active").notNull().default(true),
  lastCompletedDate: text("last_completed_date"),
  periodKey: text("period_key").notNull().default(""),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const vocabItems = pgTable(
  "vocab_items",
  {
    id: serial("id").primaryKey(),
    workspaceId: text("workspace_id").notNull().default("default"),
    rootArabic: text("root_arabic").notNull(),
    rootLatin: text("root_latin").notNull().default(""),
    rootMeaning: text("root_meaning").notNull(),
    rootFrequency: integer("root_frequency").notNull().default(1),
    sampleWordUthmani: text("sample_word_uthmani").notNull(),
    sampleTranslit: text("sample_translit").notNull().default(""),
    sampleMeaningEn: text("sample_meaning_en").notNull().default(""),
    sourceVerseKey: text("source_verse_key").notNull(),
    mastery: text("mastery").notNull().default("learning"), // 'learning' | 'reviewing' | 'mastered'
    reviewCount: integer("review_count").notNull().default(0),
    notes: text("notes").notNull().default(""),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("vocab_ws_root_idx").on(table.workspaceId, table.rootArabic),
  ]
);

export const threads = pgTable("threads", {
  id: serial("id").primaryKey(),
  workspaceId: text("workspace_id").notNull().default("default"),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  shareSlug: text("share_slug").notNull().unique(),
  isPublic: boolean("is_public").notNull().default(true),
  tag: text("tag").notNull().default("Reflection"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const threadItems = pgTable(
  "thread_items",
  {
    id: serial("id").primaryKey(),
    threadId: integer("thread_id")
      .notNull()
      .references(() => threads.id, { onDelete: "cascade" }),
    verseKey: text("verse_key")
      .notNull()
      .references(() => verses.verseKey, { onDelete: "cascade" }),
    note: text("note").notNull().default(""),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [index("thread_items_thread_idx").on(table.threadId)]
);

export const bookmarks = pgTable(
  "bookmarks",
  {
    id: serial("id").primaryKey(),
    workspaceId: text("workspace_id").notNull().default("default"),
    verseKey: text("verse_key")
      .notNull()
      .references(() => verses.verseKey, { onDelete: "cascade" }),
    label: text("label").notNull().default(""),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("bookmarks_ws_verse_idx").on(table.workspaceId, table.verseKey),
  ]
);

export const userNotes = pgTable(
  "user_notes",
  {
    id: serial("id").primaryKey(),
    workspaceId: text("workspace_id").notNull().default("default"),
    verseKey: text("verse_key")
      .notNull()
      .references(() => verses.verseKey, { onDelete: "cascade" }),
    note: text("note").notNull().default(""),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("user_notes_ws_verse_idx").on(table.workspaceId, table.verseKey),
  ]
);

export const mistakeMarkers = pgTable(
  "mistake_markers",
  {
    id: serial("id").primaryKey(),
    workspaceId: text("workspace_id").notNull().default("default"),
    verseKey: text("verse_key")
      .notNull()
      .references(() => verses.verseKey, { onDelete: "cascade" }),
    wordPosition: integer("word_position").notNull(),
    wordText: text("word_text").notNull().default(""),
    severity: text("severity").notNull().default("amber"), // 'amber' | 'red'
    note: text("note").notNull().default(""),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("mistake_ws_verse_pos_idx").on(
      table.workspaceId,
      table.verseKey,
      table.wordPosition
    ),
  ]
);

export const khatamPlans = pgTable("khatam_plans", {
  workspaceId: text("workspace_id").primaryKey(),
  title: text("title").notNull().default("30-Day Khatam"),
  targetDays: integer("target_days").notNull().default(30),
  startDate: text("start_date").notNull(),
  currentPage: integer("current_page").notNull().default(1),
  perPrayerMode: boolean("per_prayer_mode").notNull().default(true),
  isActive: boolean("is_active").notNull().default(true),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const readingLog = pgTable(
  "reading_log",
  {
    id: serial("id").primaryKey(),
    workspaceId: text("workspace_id").notNull().default("default"),
    date: text("date").notNull(),
    versesRead: integer("verses_read").notNull().default(0),
    pagesRead: integer("pages_read").notNull().default(0),
    minutesRead: integer("minutes_read").notNull().default(0),
  },
  (table) => [
    uniqueIndex("reading_log_ws_date_idx").on(table.workspaceId, table.date),
  ]
);

export const offlinePacks = pgTable(
  "offline_packs",
  {
    id: serial("id").primaryKey(),
    workspaceId: text("workspace_id").notNull().default("default"),
    surahId: integer("surah_id")
      .notNull()
      .references(() => surahs.id, { onDelete: "cascade" }),
    includeAudio: boolean("include_audio").notNull().default(true),
    sizeKb: integer("size_kb").notNull().default(0),
    downloadedAt: timestamp("downloaded_at").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("offline_packs_ws_surah_idx").on(
      table.workspaceId,
      table.surahId
    ),
  ]
);
