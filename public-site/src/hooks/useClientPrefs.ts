'use client';

import { useSyncExternalStore } from 'react';

const PREFS_EVENT = 'netcafe-prefs-change';
const emptySubscribe = () => () => {};

/**
 * Returns `false` during SSR/hydration and `true` immediately after on the client.
 * Useful for client-only values like current day/time without triggering
 * React 19 `set-state-in-effect` or Next.js prerender time errors.
 */
export function useIsHydrated(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
}

function subscribeStorage(callback: () => void) {
  window.addEventListener('storage', callback);
  window.addEventListener(PREFS_EVENT, callback);
  return () => {
    window.removeEventListener('storage', callback);
    window.removeEventListener(PREFS_EVENT, callback);
  };
}

export function useStoredPreference(key: string): string | null {
  return useSyncExternalStore(
    subscribeStorage,
    () => window.localStorage.getItem(key),
    () => null
  );
}

export function setStoredPreference(key: string, value: string): void {
  window.localStorage.setItem(key, value);
  window.dispatchEvent(new Event(PREFS_EVENT));
}

function subscribeColorScheme(callback: () => void) {
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  media.addEventListener('change', callback);
  return () => media.removeEventListener('change', callback);
}

export function usePrefersDarkScheme(): boolean {
  return useSyncExternalStore(
    subscribeColorScheme,
    () => window.matchMedia('(prefers-color-scheme: dark)').matches,
    () => false
  );
}
