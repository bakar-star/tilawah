# AI Recitation (`/recite`)

Recognition engine: **Tilawa** (`@tilawa/core` 2.5.1, MIT; model weights CC BY 4.0, credit "Tilawa (tilawa.dev)").
It runs entirely in the browser (onnxruntime-web, WASM). Audio is never uploaded or stored. Telemetry is switched off.

- First use downloads the speech model (about 25 MB on phones, 68 MB on desktop) from tilawa.dev and caches it in the browser.
  To self-host the model and WASM instead, pass `assetBase` / `wasmPaths` in `src/lib/recitation/engine.ts` (`createTilawa`).
- No API keys or environment variables are needed.
- Only counts and mistake positions are saved, via `/api/recitations` (local first, synced to Firestore `users/{uid}/workspace/recitations`).
- **Deploy `firestore.rules`** (it now allows the `recitations` key): `firebase deploy --only firestore:rules`.
- Feedback covers missed, extra and different words. Tajweed / pronunciation checking is not enabled and not claimed.

Code map: `src/lib/recitation/{words,tracker,hidden,engine,session-record}.ts`, UI in `src/components/recite/`.
Tests: `tests/recitation-*.test.ts` (the engine test drives the real Tilawa tracker/checker with synthetic phoneme evidence;
it does not test model accuracy on real voices).
