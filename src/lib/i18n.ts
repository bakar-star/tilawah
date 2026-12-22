"use client";
import { useCallback, useSyncExternalStore } from "react";

export type Lang = "en" | "ar" | "ha" | "ur";
export const LANGS: Array<{ code: Lang; label: string }> = [
  { code: "en", label: "English" },
  { code: "ar", label: "العربية" },
  { code: "ha", label: "Hausa" },
  { code: "ur", label: "اردو" },
];
const RTL: Lang[] = ["ar", "ur"];
const KEY = "tilawah:lang";

// Order of values: en, ar, ha, ur. Hausa and Urdu strings should get a native-speaker review.
const D: Record<string, [string, string, string, string]> = {
  "nav.recite": ["Recite", "التلاوة", "Tilawa", "تلاوت"],
  "nav.home": ["Home", "الرئيسية", "Gida", "ہوم"],
  "nav.read": ["Read", "اقرأ", "Karatu", "پڑھیں"],
  "nav.memorise": ["Memorise", "احفظ", "Haddace", "یاد کریں"],
  "nav.daily": ["Daily", "يومي", "Kullum", "روزانہ"],
  "nav.community": ["Community", "المجتمع", "Al’umma", "کمیونٹی"],
  "nav.profile": ["Profile", "الملف الشخصي", "Bayani", "پروفائل"],
  "nav.more": ["More", "المزيد", "Ƙari", "مزید"],
  "hint.read": ["Reader, listening & library", "القراءة والاستماع والمكتبة", "Mai karatu, sauraro da ɗakin karatu", "مطالعہ، سماعت اور لائبریری"],
  "hint.memorise": ["Hifz, practice & khatam", "الحفظ والتدريب والختمة", "Haddacewa, atisaye da khatam", "حفظ، مشق اور ختم"],
  "hint.daily": ["Hisnul Muslim & calendar", "حصن المسلم والتقويم", "Hisnul Muslim da kalanda", "حصن المسلم اور کیلنڈر"],
  "hint.community": ["Circles & shared goals", "الحلقات والأهداف المشتركة", "Ƙungiyoyi da manufofin haɗin kai", "حلقے اور مشترکہ اہداف"],
  "hint.profile": ["Your space & preferences", "مساحتك وتفضيلاتك", "Wurinka da zaɓuɓɓukanka", "آپ کی جگہ اور ترجیحات"],
  "nav.reader": ["Reader", "القارئ", "Mai karatu", "ریڈر"],
  "nav.listen": ["Listen", "استماع", "Saurara", "سنیں"],
  "nav.hifz": ["Hifz & Salah", "الحفظ والصلاة", "Haddar da Sallah", "حفظ اور نماز"],
  "nav.hifzShort": ["Hifz", "الحفظ", "Haddar", "حفظ"],
  "nav.library": ["Library", "المكتبة", "Ɗakin karatu", "لائبریری"],
  "nav.circles": ["Circles", "الحلقات", "Ƙungiyoyi", "حلقات"],
  "nav.adhkar": ["Hisnul Muslim", "حصن المسلم", "Hisnul Muslim", "حصن المسلم"],
  "hint.adhkar": ["Daily adhkar & duas", "أذكار وأدعية اليوم", "Azkar da addu’o’i na yau", "روزانہ اذکار و دعائیں"],
  "nav.calendar": ["Islamic calendar", "التقويم الهجري", "Kalandar Musulunci", "اسلامی کیلنڈر"],
  "hint.home": ["Today at a glance", "نظرة على يومك", "Ranar yau a taƙaice", "آج کا خلاصہ"],
  "hint.reader": ["Read & study", "اقرأ وادرس", "Karanta da nazari", "پڑھیں اور سمجھیں"],
  "hint.listen": ["Reciters & playlists", "القرّاء وقوائم التشغيل", "Makaranta da jerin sauraro", "قاری اور پلے لسٹ"],
  "hint.hifz": ["Memorize & plan", "احفظ ونظّم", "Haddace da tsari", "حفظ اور منصوبہ"],
  "hint.library": ["Saved & offline", "المحفوظات دون اتصال", "Ajiya da ba intanet", "محفوظ اور آف لائن"],
  "hint.circles": ["Shared weekly goal", "هدف أسبوعي مشترك", "Manufar mako guda", "مشترکہ ہفتہ وار ہدف"],
  "pal.placeholder": ["Type a command or page…", "اكتب أمرًا أو صفحة…", "Rubuta umarni ko shafi…", "کوئی کمانڈ یا صفحہ لکھیں…"],
  "pal.goTo": ["Go to {x}", "انتقل إلى {x}", "Je zuwa {x}", "{x} پر جائیں"],
  "pal.search": ["Search the Quran", "ابحث في القرآن", "Binciko Alƙur’ani", "قرآن میں تلاش کریں"],
  "pal.theme": ["Switch theme", "تبديل المظهر", "Canja jigo", "تھیم بدلیں"],
  "pal.focusOn": ["Enter focus mode", "تفعيل وضع التركيز", "Shiga yanayin mayar da hankali", "فوکس موڈ آن کریں"],
  "pal.focusOff": ["Leave focus mode", "إيقاف وضع التركيز", "Fita daga yanayin mayar da hankali", "فوکس موڈ بند کریں"],
  "pal.timer": ["Start hifz focus timer", "ابدأ مؤقّت تركيز الحفظ", "Fara lokacin mayar da hankali na haddace", "حفظ فوکس ٹائمر شروع کریں"],
  "pal.recite": ["Recite to unlock an ayah", "اتلُ لفتح الآية", "Karanta don buɗe aya", "تلاوت کر کے آیت کھولیں"],
  "nav.practice": ["Practice", "التدريب", "Motsa jiki", "مشق"],
  "pal.autoTheme": ["Toggle time-of-day theme", "تبديل مظهر وقت اليوم", "Canja jigo bisa lokacin rana", "دن کے وقت کے مطابق تھیم آن/آف"],
  "pal.language": ["Language: {x}", "اللغة: {x}", "Harshe: {x}", "زبان: {x}"],
  "pal.none": ["No match.", "لا توجد نتيجة.", "Babu sakamako.", "کوئی نتیجہ نہیں۔"],
  "timer.title": ["Hifz focus session", "جلسة تركيز الحفظ", "Zaman mayar da hankali na haddace", "حفظ فوکس سیشن"],
  "timer.body": ["Everything except your reading dims until the timer ends.", "يخفت كل شيء عدا القراءة حتى ينتهي المؤقّت.", "Komai sai karatunka zai dushe har lokaci ya ƙare.", "ٹائمر ختم ہونے تک پڑھائی کے سوا سب مدھم رہے گا۔"],
  "timer.min": ["{n} min", "{n} د", "mintuna {n}", "{n} منٹ"],
  "timer.end": ["End session", "إنهاء الجلسة", "Kawo ƙarshen zama", "سیشن ختم کریں"],
  "common.cancel": ["Cancel", "إلغاء", "Soke", "منسوخ"],
  "common.language": ["Language", "اللغة", "Harshe", "زبان"],
};

const IDX: Record<Lang, number> = { en: 0, ar: 1, ha: 2, ur: 3 };
const subs = new Set<() => void>();
let current: Lang = "en";
let inited = false;

function applyDoc() {
  document.documentElement.lang = current;
  document.documentElement.dir = RTL.includes(current) ? "rtl" : "ltr";
}
function init() {
  if (inited || typeof window === "undefined") return;
  inited = true;
  try {
    const s = localStorage.getItem(KEY) as Lang | null;
    if (s && s in IDX) current = s;
  } catch {}
  applyDoc();
}
function subscribe(cb: () => void) { subs.add(cb); return () => { subs.delete(cb); }; }
const getSnapshot = () => { init(); return current; };
const getServerSnapshot = (): Lang => "en";

export function setLang(l: Lang) {
  current = l;
  try { localStorage.setItem(KEY, l); } catch {}
  applyDoc();
  subs.forEach((f) => f());
}

export function useI18n() {
  const lang = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const t = useCallback((key: string, vars?: Record<string, string | number>) => {
    let s = D[key]?.[IDX[lang]] ?? D[key]?.[0] ?? key;
    if (vars) for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, String(v));
    return s;
  }, [lang]);
  return { lang, t, setLang, isRtl: RTL.includes(lang) };
}
