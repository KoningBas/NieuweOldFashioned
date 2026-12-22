// Light, dark or whatever the device says. The bootstrap script in
// admin/index.html sets the theme before first paint; this keeps it current.

import { useSyncExternalStore } from 'react';

export type ThemeChoice = 'system' | 'light' | 'dark';

const KEY = 'admin-theme';
const listeners = new Set<() => void>();
const deviceIsLight = () => matchMedia('(prefers-color-scheme: light)');

function readChoice(): ThemeChoice {
  try {
    const stored = localStorage.getItem(KEY);
    // Dark stays the default for anyone who never chose.
    return stored === 'light' || stored === 'system' ? stored : 'dark';
  } catch {
    return 'dark';
  }
}

let choice = readChoice();

function apply() {
  const light = choice === 'light' || (choice === 'system' && deviceIsLight().matches);
  const theme = light ? 'light' : 'dark';
  document.documentElement.dataset.theme = theme;
  document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((meta) => {
    meta.media = meta.dataset.for === theme ? 'all' : 'not all';
  });
}

/** Called once at startup: follow the device while the choice is "system". */
export function followDeviceTheme() {
  deviceIsLight().addEventListener('change', apply);
}

export function setThemeChoice(next: ThemeChoice) {
  choice = next;
  try {
    localStorage.setItem(KEY, next);
  } catch {
    // Storage blocked: the choice lasts until the app closes.
  }
  apply();
  listeners.forEach((run) => run());
}

export function useThemeChoice(): ThemeChoice {
  return useSyncExternalStore((run) => {
    listeners.add(run);
    return () => { listeners.delete(run); };
  }, () => choice);
}
