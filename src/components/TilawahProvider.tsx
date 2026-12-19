"use client";

import { workspaceRequest } from "@/lib/static-api";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { PreferencesDTO, ThemeMode } from "@/lib/types";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

interface ToastItem {
  id: number;
  message: string;
  tone?: "neutral" | "success" | "gold";
}

interface TilawahContextValue {
  preferences: PreferencesDTO;
  updatePreferences: (patch: Partial<PreferencesDTO>) => void;
  cycleTheme: () => void;
  focusMode: boolean;
  setFocusMode: (v: boolean) => void;
  searchOpen: boolean;
  setSearchOpen: (v: boolean) => void;
  isOnline: boolean;
  swReady: boolean;
  canInstallPwa: boolean;
  installPwa: () => Promise<void>;
  toasts: ToastItem[];
  showToast: (message: string, tone?: ToastItem["tone"]) => void;
}

const TilawahContext = createContext<TilawahContextValue | null>(null);

const THEME_ORDER: ThemeMode[] = ["daylight", "sepia", "oled"];

export function TilawahProvider({
  initialPreferences,
  children,
}: {
  initialPreferences: PreferencesDTO;
  children: ReactNode;
}) {
  const [preferences, setPreferences] = useState<PreferencesDTO>(initialPreferences);
  const [focusMode, setFocusMode] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const [swReady, setSwReady] = useState(false);
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(
    null
  );
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastIdRef = useRef(1);
  const pendingPatchRef = useRef<Partial<PreferencesDTO>>({});
  const saveTimerRef = useRef<number | null>(null);

  useEffect(() => () => {
    if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
    pendingPatchRef.current = {};
  }, []);

  const showToast = useCallback(
    (message: string, tone: ToastItem["tone"] = "neutral") => {
      const id = toastIdRef.current++;
      setToasts((prev) => [...prev.slice(-2), { id, message, tone }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3000);
    },
    []
  );

  // Sync theme attribute on <html>
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", preferences.theme);
    try {
      localStorage.setItem("tilawah:theme", preferences.theme);
    } catch {
      // ignore
    }
  }, [preferences.theme]);

  // Register Service Worker & online/offline listeners & Cmd+K shortcut
  useEffect(() => {
    const syncTimer = window.setTimeout(() => setIsOnline(navigator.onLine), 0);
    const onOnline = () => {
      setIsOnline(true);
      showToast("Back online", "success");
    };
    const onOffline = () => {
      setIsOnline(false);
      showToast("Offline mode — saved packs remain available", "gold");
    };
    const onSyncError = () => showToast("Couldn't save on this device. Check storage and try again.", "gold");
    const onSyncPending = () => showToast("Saved on this device. Sync will retry when connected.", "gold");
    window.addEventListener("tilawah:sync-pending", onSyncPending);
    window.addEventListener("tilawah:sync-error", onSyncError);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallEvent(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register(`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/sw.js`)
        .then(() => setSwReady(true))
        .catch(() => setSwReady(false));
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);

      }
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.clearTimeout(syncTimer);
      window.removeEventListener("tilawah:sync-pending", onSyncPending);
      window.removeEventListener("tilawah:sync-error", onSyncError);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [showToast]);

  const flushPreferences = useCallback(() => {
    const patch = pendingPatchRef.current;
    pendingPatchRef.current = {};
    if (Object.keys(patch).length === 0) return;
    workspaceRequest("/api/preferences", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    }).catch(() => {
      window.dispatchEvent(new Event("tilawah:sync-error"));
    });
  }, []);

  const updatePreferences = useCallback(
    (patch: Partial<PreferencesDTO>) => {
      setPreferences((prev) => ({ ...prev, ...patch }));
      pendingPatchRef.current = { ...pendingPatchRef.current, ...patch };
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = window.setTimeout(flushPreferences, 220);
    },
    [flushPreferences]
  );

  const cycleTheme = useCallback(() => {
    const idx = THEME_ORDER.indexOf(preferences.theme);
    const next = THEME_ORDER[(idx + 1) % THEME_ORDER.length];
    updatePreferences({ theme: next });
    const label =
      next === "daylight" ? "Daylight" : next === "sepia" ? "Warm Sepia" : "OLED Dark";
    showToast(`Theme: ${label}`);
  }, [preferences.theme, updatePreferences, showToast]);

  const installPwa = useCallback(async () => {
    if (!installEvent) return;
    await installEvent.prompt();
    const { outcome } = await installEvent.userChoice;
    if (outcome === "accepted") {
      showToast("Tilawah added to your home screen", "success");
      setInstallEvent(null);
    }
  }, [installEvent, showToast]);

  return (
    <TilawahContext.Provider
      value={{
        preferences,
        updatePreferences,
        cycleTheme,
        focusMode,
        setFocusMode,
        searchOpen,
        setSearchOpen,
        isOnline,
        swReady,
        canInstallPwa: Boolean(installEvent),
        installPwa,
        toasts,
        showToast,
      }}
    >
      {children}
    </TilawahContext.Provider>
  );
}

export function useTilawah() {
  const ctx = useContext(TilawahContext);
  if (!ctx) throw new Error("useTilawah must be used inside TilawahProvider");
  return ctx;
}
