# Tilawah (تلاوة)

> *Read with clarity. Memorize with confidence. Recite in your Salah.*

An offline-first, ad-free, zero-signup Quran reading, memorization (Hifz), and Salah recitation companion built with **Next.js (App Router)**, **React 19**, **Tailwind CSS v4**, **PostgreSQL**, and **Drizzle ORM**.

---

## Features

- **Complete Quran Corpus**: All 114 Surahs, 6,236 verses, 30 Juz, and 604 15-line Madani pages, with 77,429 words (Uthmani, IndoPak, word-by-word English glosses, transliteration, and exact Madani line numbers), plus full **Warsh 'an Nafi'** text.
- **Adaptive Mushaf Reader (`/reader`)**:
  - **Study Flow** (verse-by-verse with optional inline word-by-word translation) and **Mushaf 15L** (fitted 15-line Madani page, RTL page turning, swipe & arrow-key navigation, fit-to-screen, desktop two-page spread, silk ribbon bookmark, and Sajdah `۩` / Rub' al-Hizb `۞` / Ruku' `ع` markers).
  - Bundled offline fonts (**KFGQPC Uthmanic Hafs** & **IndoPak Nastaleeq**), **Daylight / Warm Sepia / OLED Dark** themes, adjustable Arabic & translation scales, and one-tap **Focus Mode** (`F`).
  - **Letter-level Tajweed** (`Off` / `Hotspots` / `Full`) with an always-accessible color-key legend.
  - **9 Translations** with optional dual-translation display: Sahih International, The Clear Quran (Khattab), Pickthall, Yusuf Ali, Hausa (Gumi), Yorùbá (Abu Rahimah), French (Hamidullah), Urdu (Jalandhry), and Indonesian.
  - **Inline Multi-Tafsir** (Ibn Kathir with full-text expansion, Al-Jalalayn, and As-Sa'di / Tazkirul Quran), **Surah Overview** modal, private per-verse notes, one-tap copy, shareable PNG quote cards, and silent auto-scroll.
- **Persistent Audio & Hifz Engine (`/listen` & global dock)**:
  - **18 reciters** spanning Hafs Murattal, Mujawwad, Mu'allim, and Warsh 'an Nafi', with curated and custom Surah queues.
  - Continuous full-Surah playback with **behind-text live ayah band and gliding word-by-word glow** (synced via millisecond word timestamps on supported reciters, character-weighted ayah tracking on untimed Hafs reciters), smart auto-scroll with a *"Jump to playing aya"* pill, speed control, volume/mute, repeat Surah, sleep timer, and **Media Session API** lock-screen controls.
  - **Hifz & Echo Pause** (`Off` / `1×` / `1.5×`) with optional voice recording & replay, granular `1×–10×` range looper, cumulative stacking loop (`1`, `1–2`, `1–3`…), **6 blur/reveal self-test modes**, and amber/red **mistake markers**.
- **Hifz & Salah Hub (`/hifz`)**:
  - **Salah Recitation Planner** (Fajr–Isha plus optional Sunnah, Witr, and Tahajjud), **Pre-Prayer 60-Second Glance** modal, optional city/country prayer times (Aladhan API), and automatic daily rollover.
  - **SM-2 Spaced Repetition** (`Sabaq` / `Sabqi` / `Manzil`), **114-Surah Mastery Map**, and one-tap **Send to Salah**.
  - **Mutashabihat Guard**: 32 curated look-alike verse pairs plus custom personal pairs with LCS sequence diff highlighting and Quiz Mode.
  - **Khatam Planner**: Target-day completion tracker that calmly recalculates daily and per-prayer pages.
- **Roots & Morphology (`/roots`, `/roots/[root]`)**: 1,651 Quranic roots covering 50,268 rooted words (with POS, lemma, and verb form across all 77,429 words) and per-root verse concordance pages.
- **Library, Search & Offline PWA (`/library`, `/threads/share/[slug]`, `⌘K`)**:
  - Verse threads (edit, reorder, public read-only share links), high-frequency vocabulary deck with flashcards, searchable bookmarks with editable labels, gentle wirds with automatic daily/Friday rollover, and reading log.
  - Per-browser anonymous workspace isolation (`tilawah_ws` cookie), **JSON backup export/import**, and **sync code** transfer.
  - Service worker (`public/sw.js`) with HTTP `206` Range support for cached MP3s, IndexedDB Surah packs (text + full-Surah & per-verse audio), one-tap **Download Entire Quran Text**, and browser storage meter.

---

## Project Structure

```text
.
├── public/
│   ├── fonts/                  # Bundled UthmanicHafs.woff2 & IndoPak.woff2
│   ├── images/                 # Hero/Salah artwork & PWA icons (192, 512)
│   ├── manifest.webmanifest    # PWA manifest
│   └── sw.js                   # Offline-first service worker (with audio Range support)
├── scripts/
│   ├── enrich-full-quran.ts    # Applies Tajweed, Warsh, markers, morphology, roots & extra Mutashabihat
│   └── push-to-github.sh       # Safe helper to create/push repo using GITHUB_TOKEN
├── src/
│   ├── app/
│   │   ├── api/                # REST endpoints (surahs, pages, search, recitation, tafsir, translations, etc.)
│   │   ├── hifz/               # Hifz, Salah planner, Mutashabihat & Khatam hub
│   │   ├── library/            # Threads, vocabulary, bookmarks, offline packs & backup/sync
│   │   ├── listen/             # Reciters & playlist hub
│   │   ├── reader/             # Study Flow & 15-line Madani Mushaf workspace
│   │   ├── roots/              # Roots explorer & [root] concordance
│   │   ├── threads/share/      # Read-only shared thread pages
│   │   ├── globals.css         # Themes (Daylight, Sepia, OLED), fonts, Tajweed & highlight styles
│   │   ├── layout.tsx          # Root layout & providers
│   │   └── page.tsx            # Home / Continue dashboard & full Quran directory
│   ├── components/             # UI shell, global audio provider/dock, modals, and reader/
│   ├── db/
│   │   ├── seed-data/          # Bundled quran-full.json.gz, quran-enrichment.json.gz, lexicon & curated data
│   │   ├── index.ts            # Drizzle + pg Pool client
│   │   ├── schema.ts           # PostgreSQL schema
│   │   └── seed.ts             # Idempotent full-Quran seed script
│   ├── lib/                    # Queries, types, Arabic normalization, Tajweed parser, offline store, workspace
│   └── middleware.ts           # Anonymous per-browser workspace cookie
├── .env.example
├── .gitattributes
├── .gitignore
├── drizzle.config.json
├── eslint.config.mjs
├── next.config.ts
├── package.json
└── tsconfig.json
```

---

## Getting Started

### Prerequisites

- **Node.js** 20+ (22 recommended)
- **PostgreSQL** 14+

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

```bash
cp .env.example .env
```

Edit `.env` if your PostgreSQL connection string differs from `postgresql://postgres:postgres@127.0.0.1:5432/app_db`.

### 3. Push the schema and seed the database

```bash
# Uses drizzle.config.json (local default):
npx drizzle-kit push

# Or push to a custom DATABASE_URL (e.g. Neon, Supabase, Railway):
# npx drizzle-kit push --dialect=postgresql --schema=./src/db/schema.ts --url="$DATABASE_URL"

# Seed all 114 Surahs, 6,236 verses, 77,429 words, and starter data (offline from bundled archive):
npx tsx src/db/seed.ts

# Enrich with letter-level Tajweed, Warsh text, Hizb/Ruku/Sajdah, 1,651 roots, morphology & 32 Mutashabihat pairs:
npx tsx scripts/enrich-full-quran.ts
```

Both seed scripts are idempotent and read from the compressed archives in `src/db/seed-data/` with no external downloads required. Pass `--from-upstream` to `scripts/enrich-full-quran.ts` if you want to re-fetch the enrichment datasets directly from their upstream APIs.

### 4. Run the app

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start Next.js development server |
| `npm run build` | Build production bundle |
| `npm run start` | Start production server |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Run TypeScript type check (`tsc --noEmit`) |
| `npx tsx src/db/seed.ts` | Seed full Quran & starter data (`FORCE_SEED=1` to force re-upsert) |
| `npx tsx scripts/enrich-full-quran.ts` | Populate Tajweed, Warsh, morphology, roots & extra Mutashabihat |

---

## Live Demo & GitHub Pages Deployment

The static web app is published to **GitHub Pages** from the `gh-pages` branch:
**[https://bakar-star.github.io/tilawah/](https://bakar-star.github.io/tilawah/)**

On GitHub Pages, Tilawah runs completely client-side with zero backend needed: all 114 Surahs, 6,236 verses, Tajweed markup, Warsh text, and 1,651 roots are served as static JSON from `data/`, personal data persists in `localStorage`/IndexedDB, and live recitation timestamps, Tafsir, translations, and prayer times fetch directly from their CORS-enabled public APIs.

To rebuild and redeploy the `gh-pages` branch from a seeded database:

```bash
node scripts/build-gh-pages.mjs --base-path=/tilawah
# Then push /tmp/tilawah-gh-pages/out to the gh-pages branch
```

---

## Data & Audio Sources

- **Quran text, word-by-word glosses, Madani line numbers, Surah info & timestamps**: [Quran.com API](https://quran.com)
- **Fonts**: KFGQPC Uthmanic Hafs & IndoPak Nastaleeq (via Quran Foundation)
- **Tajweed markup & metadata**: [AlQuran Cloud](https://alquran.cloud)
- **Warsh text & multilingual translations**: [fawazahmed0/quran-api](https://github.com/fawazahmed0/quran-api)
- **Morphology & roots**: [mustafa0x/quran-morphology](https://github.com/mustafa0x/quran-morphology)
- **On-demand Tafsir**: [spa5k/tafsir_api](https://github.com/spa5k/tafsir_api)
- **Audio recitations**: QuranicAudio, EveryAyah, QuranCDN, and MP3Quran
- **Prayer times**: [Aladhan API](https://aladhan.com/prayer-times-api)
