import { ADHKAR, CATS, DUAS, type Cat, type Dhikr } from "./adhkar";
import { normalizeArabic } from "./arabic";

export type Item = Dhikr & { cat: Cat };

/** Every dhikr and dua in one list; the morning/evening set is category "daily". */
export const ALL_ITEMS: Item[] = [...ADHKAR.map((d) => ({ ...d, cat: "daily" as Cat })), ...DUAS];

const catLabel = (cat: Cat) => CATS.find((c) => c.id === cat)?.label ?? "";
const latin = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/['’`ʿʾ\-]/g, "").replace(/\s+/g, " ").trim();
const haystack = (d: Item) => `${normalizeArabic(d.ar)} ${latin(`${d.tr ?? ""} ${d.en} ${d.source} ${catLabel(d.cat)}`)}`;

/** Every word typed must appear somewhere in the dua (Arabic, transliteration, meaning, source or category). */
export function searchItems(query: string, items: Item[] = ALL_ITEMS): Item[] {
  const words = latin(query).split(" ").filter(Boolean);
  if (!words.length) return items;
  return items.filter((d) => {
    const h = haystack(d);
    return words.every((w) => h.includes(w) || h.includes(normalizeArabic(w)));
  });
}

export function parseFavourites(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const v: unknown = JSON.parse(raw);
    return Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === "string"))] : [];
  } catch { return []; }
}

export function toggleFavourite(ids: string[], id: string): string[] {
  return ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id];
}
