"use client";

import { useSyncExternalStore } from "react";

const listeners = new Set<() => void>();

function subscribe(cb: () => void) {
  listeners.add(cb);
  window.addEventListener("storage", cb);
  window.addEventListener("hashchange", cb);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", cb);
    window.removeEventListener("hashchange", cb);
  };
}

/** Writes to localStorage and tells every component reading it. */
export function setStored(key: string, value: string | null) {
  if (value === null) localStorage.removeItem(key);
  else localStorage.setItem(key, value);
  listeners.forEach((l) => l());
}

/** A browser-only value (localStorage, location) that renders `server` on the server. */
export function useBrowser<T extends string | null>(get: () => T, server: T): T {
  return useSyncExternalStore(subscribe, get, () => server);
}

export const useStored = (key: string) => useBrowser(() => localStorage.getItem(key), null);
export const useOrigin = () => useBrowser(() => location.origin, "https://YOUR-RILLO-SITE");
