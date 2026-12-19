export type InstallMode = "native" | "ios" | "none";
const DISMISS_MS = 30 * 86_400_000;

/**
 * When to offer "install the app". Never inside the installed app, never on a first visit,
 * and not again for 30 days after the person says no.
 */
export function decideInstallPrompt(o: { canInstall: boolean; ios: boolean; standalone: boolean; visits: number; dismissedAt: number | null; now: number }): InstallMode {
  if (o.standalone || o.visits < 2) return "none";
  if (o.dismissedAt !== null && o.now - o.dismissedAt < DISMISS_MS) return "none";
  if (o.canInstall) return "native";
  return o.ios ? "ios" : "none";
}

export const isIosSafari = (ua: string) => /iPad|iPhone|iPod/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua);
