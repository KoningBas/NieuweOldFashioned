// Edits outlive their screen. Each editor has one queue under its own key, for
// as long as the app is open. Leaving a screen writes what waits once more; when
// that fails the edit stays here, LostWork says so, and coming back to the
// screen picks it up again. In memory only: customer data never stays behind on
// the device.

import { createRowQueue, REFUSED, type RowQueue, type SaveRow } from './rowQueue';
import { setUnsavedWork } from './unsavedWork';

type Edit = Record<string, unknown>;

interface Held {
  queue: RowQueue<Edit>;
  save: SaveRow<Edit>;
  /** Names the edit in a message: "notitie bij Lars de Boer". */
  what: () => string;
  screens: number;
  failed: boolean;
  refused: boolean;
}

const all = new Map<string, Held>();

export interface Lost {
  what: string[];
  /** A retry is under way. */
  busy: boolean;
}
let lost: Lost = { what: [], busy: false };
let retrying = false;
const listeners = new Set<() => void>();

const withoutScreen = () => [...all.values()].filter((h) => h.screens === 0 && h.queue.busy());

function announce() {
  const waiting = withoutScreen();
  setUnsavedWork(waiting.length > 0, 'held');
  lost = { what: waiting.filter((h) => h.failed).map((h) => h.what()), busy: retrying };
  listeners.forEach((run) => run());
}

function hold(key: string): Held {
  let held = all.get(key);
  if (!held) {
    const made: Held = {
      queue: createRowQueue<Edit>((id, edit) => made.save(id, edit)),
      save: async () => 'Opslaan lukt niet.', what: () => '', screens: 0, failed: false, refused: false,
    };
    all.set(key, held = made);
  }
  return held;
}

async function settle(held: Held) {
  if (!held.queue.busy()) return;
  announce();
  const outcome = await held.queue.flush();
  held.refused = outcome === REFUSED;
  held.failed = outcome !== null && !held.refused;
  announce();
}

export function queueFor<E extends object>(key: string): RowQueue<E> {
  return hold(key).queue as unknown as RowQueue<E>;
}

/** The screen with this editor is up. Call the result when it goes. */
export function attach<E extends object>(key: string, what: () => string, save: SaveRow<E>): () => void {
  const held = hold(key);
  Object.assign(held, { what, save, failed: false });
  held.screens += 1;
  announce();
  return () => {
    held.screens -= 1;
    if (held.screens === 0) void settle(held);
  };
}

/** For a change that comes after the screen is gone, such as an undo. */
export function writeWithoutScreen(key: string) {
  void settle(hold(key));
}

export const getLost = () => lost;
export function subscribeLost(run: () => void) {
  listeners.add(run);
  return () => { listeners.delete(run); };
}

/** True when everything is stored after all. */
export async function retryLost(): Promise<boolean> {
  retrying = true;
  const waiting = withoutScreen();
  await Promise.all(waiting.map(settle));
  retrying = false;
  announce();
  return waiting.every((h) => !h.failed && !h.refused);
}

export function dropLost() {
  withoutScreen().filter((h) => h.failed).forEach((h) => h.queue.clear());
  announce();
}

let owner: string | null = null;
const cleaners: (() => void)[] = [];
/** For other things kept in memory for one user. */
export function onNewUser(clean: () => void) { cleaners.push(clean); }

/** Somebody else signed in on this device: nothing of the last one stays. */
export function startSession(userId: string) {
  if (owner === userId) return;
  owner = userId;
  all.forEach((h) => h.queue.clear());
  cleaners.forEach((clean) => clean());
  announce();
}
