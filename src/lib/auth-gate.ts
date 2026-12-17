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
