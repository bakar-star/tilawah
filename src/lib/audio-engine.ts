"use client";

/**
 * Plays a very soft, warm acoustic chime (using Web Audio API) to cue hands-free
 * Echo Pause transitions ("your turn to recite" / "next verse").
 */
export function playGentleCue(kind: "echo-start" | "echo-end" | "word" = "echo-start") {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    const now = ctx.currentTime;
    const freq = kind === "echo-start" ? 528 : kind === "echo-end" ? 396 : 440;
    osc.frequency.setValueAtTime(freq, now);
    if (kind === "echo-start") {
      osc.frequency.exponentialRampToValueAtTime(660, now + 0.14);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.045, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.3);
    osc.onended = () => {
      ctx.close().catch(() => {});
    };
  } catch {
    // Ignore autoplay restrictions
  }
}

/**
 * Plays an isolated Arabic word's audio from QuranCDN, gracefully falling back
 * to Web Speech API (ar-SA) or a subtle acoustic cue if offline/blocked.
 */
let activeWordAudio: HTMLAudioElement | null = null;

export async function playWordPronunciation(
  audioUrl: string,
  arabicText: string
): Promise<"reciter" | "speech" | "cue"> {
  if (typeof window === "undefined") return "cue";

  if (activeWordAudio) {
    activeWordAudio.pause();
    activeWordAudio = null;
  }

  return new Promise((resolve) => {
    let settled = false;
    const finish = (mode: "reciter" | "speech" | "cue") => {
      if (settled) return;
      settled = true;
      resolve(mode);
    };

    const fallback = () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        try {
          window.speechSynthesis.cancel();
          const utter = new SpeechSynthesisUtterance(arabicText);
          utter.lang = "ar-SA";
          utter.rate = 0.85;
          const voices = window.speechSynthesis.getVoices();
          const arVoice = voices.find((v) => v.lang.toLowerCase().startsWith("ar"));
          if (arVoice) {
            utter.voice = arVoice;
            window.speechSynthesis.speak(utter);
            finish("speech");
            return;
          }
        } catch {
          // fall through to cue
        }
      }
      playGentleCue("word");
      finish("cue");
    };

    try {
      const audio = new Audio(audioUrl);
      audio.preload = "auto";
      activeWordAudio = audio;
      const timeout = window.setTimeout(() => {
        if (!settled) {
          audio.pause();
          fallback();
        }
      }, 2600);

      audio.onplaying = () => {
        window.clearTimeout(timeout);
        finish("reciter");
      };
      audio.onerror = () => {
        window.clearTimeout(timeout);
        fallback();
      };
      audio.play().catch(() => {
        window.clearTimeout(timeout);
        fallback();
      });
    } catch {
      fallback();
    }
  });
}

/** Plays one word's recording to its end. Resolves false if it can't be played, so a sequence just moves on. */
function playWordToEnd(url: string, signal: AbortSignal): Promise<boolean> {
  return new Promise((resolve) => {
    if (signal.aborted || !url) return resolve(false);
    const audio = new Audio(url);
    activeWordAudio = audio;
    let done = false;
    const end = (played: boolean) => {
      if (done) return;
      done = true;
      window.clearTimeout(timer);
      signal.removeEventListener("abort", onAbort);
      audio.onended = audio.onerror = null;
      audio.pause();
      if (activeWordAudio === audio) activeWordAudio = null;
      resolve(played);
    };
    const onAbort = () => end(false);
    const timer = window.setTimeout(() => end(false), 6000);
    signal.addEventListener("abort", onAbort);
    audio.onended = () => end(true);
    audio.onerror = () => end(false);
    audio.play().catch(() => end(false));
  });
}

/**
 * Plays a verse's words one after another, reporting each word's key so the reader can highlight it.
 * Words without a recording are skipped. Abort the signal to stop.
 */
export async function playWordSequence(
  words: Array<{ key: string; audioUrl: string }>,
  opts: { onWord: (key: string | null) => void; signal: AbortSignal; gapMs?: number },
): Promise<number> {
  let played = 0;
  try {
    for (const w of words) {
      if (opts.signal.aborted) break;
      if (!w.audioUrl) continue;
      opts.onWord(w.key);
      if (await playWordToEnd(w.audioUrl, opts.signal)) played++;
      if (opts.signal.aborted) break;
      await new Promise((r) => window.setTimeout(r, opts.gapMs ?? 140));
    }
  } finally {
    opts.onWord(null);
  }
  return played;
}
