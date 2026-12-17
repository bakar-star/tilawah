// Tiny external store for the live recitation position.
// The audio dock writes to it on every animation frame; the reader overlay
// subscribes and moves the highlight without re-rendering React.

export interface PlayheadState {
  verseKey: string | null;
  wordPos: number; // 1-based word position inside the verse
  playing: boolean;
  follow: boolean; // keep the recited aya in view
}

let state: PlayheadState = {
  verseKey: null,
  wordPos: 0,
  playing: false,
  follow: true,
};
const listeners = new Set<() => void>();

export function getPlayhead(): PlayheadState {
  return state;
}

export function setPlayhead(patch: Partial<PlayheadState>) {
  const next = { ...state, ...patch };
  if (
    next.verseKey === state.verseKey &&
    next.wordPos === state.wordPos &&
    next.playing === state.playing &&
    next.follow === state.follow
  ) {
    return;
  }
  state = next;
  listeners.forEach((l) => l());
}

export function subscribePlayhead(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
