export interface BootState {
  ready: boolean;
  key: string;
  error: string;
  signedOut: boolean;
}

/** Never render the private app until auth and workspace loading both finish. */
export function getBootView(state: BootState): "loading" | "error" | "auth" | "app" {
  if (state.error) return "error";
  if (!state.ready) return "loading";
  if (state.signedOut || !state.key) return "auth";
  return "app";
}

/** Only use a prior account cache when offline, never for a new or different account. */
export function canOpenCachedWorkspace(online: boolean, cacheMarker: string | null): boolean {
  return !online && cacheMarker === "1";
}
