// Signs the beheer session out after two hours without input, so a laptop left
// open at a venue does not stay a logged-in admin.
//
// The timestamp lives in localStorage, so activity in one tab counts for all of
// them, and a browser that was closed for three hours comes back signed out.

import { useCallback, useEffect, useRef, useState } from 'react';

const KEY = 'admin-last-activity';
const IDLE_MS = 2 * 60 * 60 * 1000;
/** How long the warning stays on screen before the sign-out fires. */
const WARN_MS = 60 * 1000;
/** Activity is noisy; one write per this many ms is enough. */
const WRITE_EVERY_MS = 15_000;
const ACTIVITY_EVENTS = ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const;

function readLastActivity(): number {
  try {
    const raw = localStorage.getItem(KEY);
    const parsed = raw ? Number(raw) : NaN;
    return Number.isFinite(parsed) ? parsed : 0;
  } catch {
    return 0;
  }
}

function writeLastActivity(at: number) {
  try {
    localStorage.setItem(KEY, String(at));
  } catch {
    // Storage blocked: the session then runs on the in-memory value only.
  }
}

export function clearActivity() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing stored.
  }
}

interface IdleLogout {
  /** Milliseconds left on the warning, or null while the session is active. */
  warningMsLeft: number | null;
  /** "Stay signed in": resets the clock and hides the warning. */
  keepAlive: () => void;
}

export function useIdleLogout(enabled: boolean, onExpire: () => void): IdleLogout {
  const [warningMsLeft, setWarningMsLeft] = useState<number | null>(null);
  const lastWriteRef = useRef(0);
  const warningRef = useRef(false);
  const expiredRef = useRef(false);
  // Kept in a ref so a new signOut identity does not tear down the listeners.
  const onExpireRef = useRef(onExpire);
  onExpireRef.current = onExpire;

  const touch = useCallback(() => {
    const now = Date.now();
    lastWriteRef.current = now;
    writeLastActivity(now);
  }, []);

  const keepAlive = useCallback(() => {
    warningRef.current = false;
    setWarningMsLeft(null);
    touch();
  }, [touch]);

  useEffect(() => {
    if (!enabled) {
      warningRef.current = false;
      expiredRef.current = false;
      setWarningMsLeft(null);
      return;
    }

    // A stored stamp from a previous session decides straight away whether this
    // session is already too old; a fresh sign-in starts the clock now.
    if (!readLastActivity()) touch();

    function onActivity() {
      // While the warning is up, only the button counts. Otherwise brushing the
      // trackpad on the way to it would silently cancel the countdown.
      if (warningRef.current) return;
      const now = Date.now();
      if (now - lastWriteRef.current < WRITE_EVERY_MS) return;
      lastWriteRef.current = now;
      writeLastActivity(now);
    }

    function check() {
      if (expiredRef.current) return;
      const idleFor = Date.now() - readLastActivity();

      if (idleFor >= IDLE_MS) {
        expiredRef.current = true;
        warningRef.current = false;
        setWarningMsLeft(null);
        clearActivity();
        onExpireRef.current();
        return;
      }
      if (idleFor >= IDLE_MS - WARN_MS) {
        warningRef.current = true;
        setWarningMsLeft(IDLE_MS - idleFor);
        return;
      }
      if (warningRef.current) {
        // Another tab was in use, so this one drops its warning again.
        warningRef.current = false;
        setWarningMsLeft(null);
      }
    }

    check();
    const timer = window.setInterval(check, 1000);
    for (const event of ACTIVITY_EVENTS) {
      window.addEventListener(event, onActivity, { passive: true });
    }
    document.addEventListener('visibilitychange', check);

    return () => {
      window.clearInterval(timer);
      for (const event of ACTIVITY_EVENTS) window.removeEventListener(event, onActivity);
      document.removeEventListener('visibilitychange', check);
    };
  }, [enabled, touch]);

  return { warningMsLeft, keepAlive };
}
