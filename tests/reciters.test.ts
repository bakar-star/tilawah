import { test } from "node:test";
import assert from "node:assert/strict";
import { RECITERS, getReciter, getSurahAudioUrl } from "../src/lib/types";

test("Al-Luhaidan uses full-surah audio without claiming ayah support", () => {
  const reciter = getReciter("muhammad_al_luhaidan");
  assert.equal(reciter.name, "Muhammad Al-Luhaidan");
  assert.equal(reciter.supportsAyahAudio, false);
  assert.equal(reciter.qdcId, undefined);
  assert.equal(getSurahAudioUrl(1, reciter.id), "https://server8.mp3quran.net/lhdan/001.mp3");
  assert.equal(getSurahAudioUrl(114, reciter.id), "https://server8.mp3quran.net/lhdan/114.mp3");
});

test("reciter ids are unique and unknown selections retain the existing default", () => {
  assert.equal(new Set(RECITERS.map((reciter) => reciter.id)).size, RECITERS.length);
  assert.equal(getReciter("unknown").id, "Alafasy_128kbps");
});
