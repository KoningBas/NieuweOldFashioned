// Installing the app on a phone or computer. Chrome and Edge hand over a prompt
// we can fire; Safari on iOS only installs from its share menu.

import { useSyncExternalStore } from 'react';

interface InstallPrompt extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export type InstallState = 'installed' | 'prompt' | 'ios' | 'unavailable';

let prompt: InstallPrompt | null = null;
let installed = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((run) => run());

/** Called at startup: the browser offers its prompt once, early. */
export function listenForInstall() {
  installed = matchMedia('(display-mode: standalone)').matches
    || (navigator as { standalone?: boolean }).standalone === true;
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    prompt = e as InstallPrompt;
    emit();
  });
  window.addEventListener('appinstalled', () => {
    installed = true;
    prompt = null;
    emit();
  });
}

function isIos(): boolean {
  // An iPad reports itself as a Mac, but no Mac has a touch screen.
  return /iPhone|iPad|iPod/.test(navigator.userAgent)
    || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
}

function state(): InstallState {
  if (installed) return 'installed';
  if (prompt) return 'prompt';
  return isIos() ? 'ios' : 'unavailable';
}

export function useInstallState(): InstallState {
  return useSyncExternalStore((run) => {
    listeners.add(run);
    return () => { listeners.delete(run); };
  }, state);
}

export async function install(): Promise<void> {
  const current = prompt;
  if (!current) return;
  await current.prompt();
  await current.userChoice;
  // A prompt works once; the browser sends a new one if it was dismissed.
  prompt = null;
  emit();
}
