export interface TajweedHotspot {
  wordIndex: number;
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
