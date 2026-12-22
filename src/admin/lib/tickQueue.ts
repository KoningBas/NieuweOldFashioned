// Ticking off is instant; the writes follow behind. One write at a time per
// line, and only the last tap counts, so a slow answer never undoes a later tap.

export function createTickQueue(
  write: (id: string, checked: boolean) => Promise<boolean>,
  /** The line is back to what is stored. */
  onFail: (id: string, stored: boolean) => void,
) {
  const wanted = new Map<string, boolean>();

  /** `stored` is what the database holds before this tap. */
  return async function tick(id: string, checked: boolean, stored: boolean): Promise<void> {
    const running = wanted.has(id);
    wanted.set(id, checked);
    if (running) return;
    for (let known = stored; wanted.get(id) !== known;) {
      const next = wanted.get(id)!;
      if (!await write(id, next)) { onFail(id, known); break; }
      known = next;
    }
    wanted.delete(id);
  };
}
