"use client";
import type { Tilawa, LoadProgress, PreparedMicrophone } from "@tilawa/core/web";
import type { TrackerEvent } from "./tracker";

/**
 * Thin wrapper around the Tilawa recognition engine (https://tilawa.dev, MIT code, CC BY 4.0 model).
 * Everything runs in the browser: audio never leaves the device. The model (about 25-70 MB) is downloaded once
 * and kept in the browser cache. Telemetry is switched off.
 */

type Sdk = typeof import("@tilawa/core/web");
let sdk: Sdk | null = null;
let sdkLoading: Promise<Sdk> | null = null;
let engine: Promise<Tilawa> | null = null;

export type Strictness = "gentle" | "standard" | "strict";

export interface ModelProgress { fraction: number; fromCache: boolean; stage: LoadProgress["stage"] }

export function loadSdk(): Promise<Sdk> {
  sdkLoading ??= import("@tilawa/core/web").then((m) => (sdk = m)).catch((e) => { sdkLoading = null; throw e; });
  return sdkLoading;
}

/** Loads (once) and returns the recognition engine. A failed load can be retried by calling again. */
export function loadEngine(onProgress?: (p: ModelProgress) => void): Promise<Tilawa> {
  if (!engine) {
    engine = loadSdk()
      .then((m) =>
        m.createTilawa({
          tier: "auto",
          telemetry: false,
          onProgress: (p) => onProgress?.({ fraction: p.fraction, fromCache: p.fromCache, stage: p.stage }),
        })
      )
      .catch((e) => { engine = null; throw e; });
  }
  return engine;
}

export const engineReady = () => engine !== null;

/**
 * Must be called synchronously inside the tap/click handler (iOS only lets audio start from a gesture).
 * Returns null if the SDK has not finished loading yet; `startSession` then opens the mic by itself.
 */
export function prepareMic(): PreparedMicrophone | null {
  try { return sdk ? sdk.prepareMicrophone() : null; } catch { return null; }
}

const POLICY: Record<Strictness, { minConfidence: number; countSelfCorrections: boolean }> = {
  gentle: { minConfidence: 0.7, countSelfCorrections: false },
  standard: { minConfidence: 0.6, countSelfCorrections: false },
  strict: { minConfidence: 0.5, countSelfCorrections: true },
};

export interface LiveSession {
  /** Stops the mic and finishes the engine's open decisions. Resolves with the final events it produced. */
  stop(): Promise<void>;
}

export interface StartOptions {
  surah: number;
  fromAyah: number;
  toAyah: number;
  strictness: Strictness;
  prepared?: PreparedMicrophone | null;
  onEvent: (e: TrackerEvent) => void;
  onLevel?: (db: number) => void;
  onError: (message: string) => void;
}

export async function startSession(o: StartOptions): Promise<LiveSession> {
  const tilawa = await loadEngine();
  const session = tilawa.startMemorization({ surah: o.surah, fromAyah: o.fromAyah, toAyah: o.toAyah }, POLICY[o.strictness]);
  const forward = (e: { type: string }) => { if (e.type === "position" || e.type === "checker") o.onEvent(e as TrackerEvent); };
  const unsubscribe = session.subscribe(forward);
  try {
    const mic = await tilawa.listen(session, {
      prepared: o.prepared ?? undefined,
      onLevel: o.onLevel,
      onError: (e) => o.onError(friendlyError(e)),
    });
    return {
      async stop() {
        try {
          const final = await mic.stop();
          final.forEach(forward); // the reducer is idempotent, so events seen twice are harmless
        } finally { unsubscribe(); session.dispose(); }
      },
    };
  } catch (e) {
    unsubscribe();
    session.dispose();
    o.prepared?.release();
    throw e;
  }
}

export function friendlyError(e: unknown): string {
  const name = (e as { name?: string } | null)?.name;
  const reason = (e as { reason?: string } | null)?.reason;
  if (name === "MicrophoneError") {
    if (reason === "denied") return "Microphone access was blocked. Allow the microphone for this site in your browser settings, then try again.";
    if (reason === "insecure-context") return "The microphone only works on a secure (https) page.";
    return "No microphone was found on this device.";
  }
  if (name === "TilawaLoadError") return "The recognition model could not be downloaded. Check your connection and try again.";
  if (name === "ModelIntegrityError") return "The downloaded model failed its safety check. Clear the site data and try again.";
  if (name === "ModelBudgetError") return "This device does not have enough memory for the recognition model.";
  if (name === "AbortError") return "Cancelled.";
  return "Something went wrong with recognition. Please try again.";
}
