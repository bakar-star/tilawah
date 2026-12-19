export interface BootState {
  ready: boolean;
  key: string;
  error: string;
  signedOut: boolean;
}

/** Wait for workspace selection; signed-out visitors use their local guest workspace. */
export function getBootView(state: BootState): "loading" | "error" | "auth" | "app" {
  if (state.error) return "error";
  if (!state.ready) return "loading";
  return "app";
}

/** Only use a prior account cache when offline, never for a new or different account. */
export function canOpenCachedWorkspace(online: boolean, cacheMarker: string | null): boolean {
  return !online && cacheMarker === "1";
}
