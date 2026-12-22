// Lets code outside a screen know whether reloading would lose something. While
// it would, a closing tab asks first.

/** Who has unsaved work. A screen can hold a form next to fields that save by
 *  themselves; one being done says nothing about the other. */
const holders = new Set<string>();
let lastSeen = -Infinity;

/** Leaving a screen flushes its last edit in the background; allow that write
 *  this long before treating the screen as done. */
const GRACE_MS = 15_000;

/** The browser's own question is the only thing that can hold a closing tab. */
function warn(e: BeforeUnloadEvent) { e.preventDefault(); }

export function setUnsavedWork(unsaved: boolean, holder = 'screen') {
  if (holders.size > 0) lastSeen = Date.now();
  if (unsaved) holders.add(holder); else holders.delete(holder);
  if (typeof window === 'undefined') return;
  if (holders.size > 0) window.addEventListener('beforeunload', warn);
  else window.removeEventListener('beforeunload', warn);
}

export function mayReload(): boolean {
  return holders.size === 0 && Date.now() - lastSeen > GRACE_MS;
}
