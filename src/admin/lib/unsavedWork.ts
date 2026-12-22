// Lets code outside a screen know whether reloading would lose something.

let current = false;
let lastSeen = 0;

/** Leaving a screen flushes its last edit in the background; allow that write
 *  this long before treating the screen as done. */
const GRACE_MS = 15_000;

export function setUnsavedWork(unsaved: boolean) {
  if (current) lastSeen = Date.now();
  current = unsaved;
}

export function mayReload(): boolean {
  return !current && Date.now() - lastSeen > GRACE_MS;
}
