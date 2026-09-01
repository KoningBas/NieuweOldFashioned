// Client-side throttle on the login form. Supabase already rate-limits its
// auth endpoint per IP; this adds a visible brake in the browser so someone
// guessing passwords on this machine runs into a wall they can see, and so a
// script pointed at the form stops getting a fast answer.
//
// Deterrence, not a wall: whoever clears localStorage clears the counter. The
// server-side limit stays the real defence.

const KEY = 'admin-login-lockout';
const MAX_FAILS = 5;
/** 1 minute, then 5, then 15 for every lock after that. */
const DELAYS_MS = [60_000, 5 * 60_000, 15 * 60_000];

export interface LockoutState {
  /** Failures since the last lock expired or the last successful sign-in. */
  fails: number;
  /** How many locks this browser has already served. Indexes DELAYS_MS. */
  tier: number;
  /** Epoch ms until which the form stays closed. 0 means open. */
  until: number;
}

const OPEN: LockoutState = { fails: 0, tier: 0, until: 0 };

function isState(v: unknown): v is LockoutState {
  if (typeof v !== 'object' || v === null) return false;
  const s = v as Record<string, unknown>;
  return typeof s.fails === 'number' && typeof s.tier === 'number' && typeof s.until === 'number';
}

function write(state: LockoutState) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Private mode or a full quota: the counter lives in memory for this page.
  }
}

/** Current state, with an expired lock already folded back to an open form. */
export function readLockout(now: number = Date.now()): LockoutState {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {
    return OPEN;
  }
  if (!raw) return OPEN;

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return OPEN;
  }
  if (!isState(parsed)) return OPEN;

  // A stored `until` far in the future survives a clock change; cap it at the
  // longest delay so a wrong system clock cannot lock the form for a year.
  const maxDelay = DELAYS_MS[DELAYS_MS.length - 1];
  const until = parsed.until > now + maxDelay ? now + maxDelay : parsed.until;

  if (until > now) return { ...parsed, until };
  if (parsed.until > 0) {
    // Lock served. Attempts start again, the tier stays, so the next lock is longer.
    return { fails: 0, tier: parsed.tier, until: 0 };
  }
  // Never locked, so the failures counted so far still stand.
  return { fails: parsed.fails, tier: parsed.tier, until: 0 };
}

/** Count one wrong password and lock the form once the allowance runs out. */
export function registerFailure(now: number = Date.now()): LockoutState {
  const current = readLockout(now);
  if (current.until > now) return current;

  const fails = current.fails + 1;
  if (fails < MAX_FAILS) {
    const next = { ...current, fails };
    write(next);
    return next;
  }

  const delay = DELAYS_MS[Math.min(current.tier, DELAYS_MS.length - 1)];
  const next: LockoutState = { fails: 0, tier: current.tier + 1, until: now + delay };
  write(next);
  return next;
}

/** Wipe the counter after a successful sign-in. */
export function clearLockout(): LockoutState {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing stored, nothing to clear.
  }
  return OPEN;
}

export function attemptsLeft(state: LockoutState): number {
  return Math.max(0, MAX_FAILS - state.fails);
}

export function lockMsLeft(state: LockoutState, now: number = Date.now()): number {
  return Math.max(0, state.until - now);
}

/** "1:05" or "0:47", for a countdown the visitor reads once a second. */
export function formatCountdown(ms: number): string {
  const total = Math.ceil(ms / 1000);
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}
