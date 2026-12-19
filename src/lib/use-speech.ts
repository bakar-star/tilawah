"use client";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

type Rec = {
  lang: string; continuous: boolean; interimResults: boolean;
  start(): void; stop(): void; abort(): void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
};
const getCtor = (): (new () => Rec) | null => {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
};

/** Browser speech recognition (Arabic). Keeps listening through pauses and exposes all spoken words so far. */
export function useSpeech(lang = "ar-SA") {
  const [listening, setListening] = useState(false);
  const [words, setWords] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const supported = useSyncExternalStore(() => () => {}, () => getCtor() !== null, () => true);
  const rec = useRef<Rec | null>(null);
  const want = useRef(false);
  const prefix = useRef<string[]>([]);
  const session = useRef<string[]>([]);

  useEffect(() => () => { want.current = false; rec.current?.abort(); }, []);

  const start = useCallback(() => {
    const Ctor = getCtor();
    if (!Ctor) return;
    setError(null);
    want.current = true;
    const r = new Ctor();
    r.lang = lang; r.continuous = true; r.interimResults = true;
    r.onresult = (e) => {
      const text = Array.from(e.results).map((x) => x[0]?.transcript ?? "").join(" ");
      session.current = text.split(/\s+/).filter(Boolean);
      setWords([...prefix.current, ...session.current]);
    };
    r.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") { want.current = false; setError("Microphone access was blocked. Allow it in your browser settings and try again."); }
      else if (e.error === "network") { want.current = false; setError("Speech recognition needs an internet connection."); }
      else if (e.error === "language-not-supported") { want.current = false; setError("Arabic speech recognition isn’t available in this browser."); }
    };
    r.onend = () => {
      prefix.current = [...prefix.current, ...session.current]; session.current = [];
      if (want.current) { try { r.start(); } catch { setListening(false); } } else setListening(false);
    };
    rec.current = r;
    try { r.start(); setListening(true); } catch { setError("Couldn’t start the microphone."); }
  }, [lang]);

  const stop = useCallback(() => { want.current = false; rec.current?.stop(); setListening(false); }, []);
  return { supported, listening, words, error, start, stop };
}
