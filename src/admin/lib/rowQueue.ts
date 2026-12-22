// Rows of a table waiting to be written. Kept apart from React so the promise
// "what failed is tried again" can be tested.

/** Returns null when it worked, or the message to show when it did not. */
export type SaveRow = (id: string) => Promise<string | null>;

export function createRowQueue(save: SaveRow) {
  const waiting = new Set<string>();
  let writing = new Set<string>();
  let running: Promise<string | null> | null = null;

  async function round(): Promise<string | null> {
    const ids = [...waiting];
    waiting.clear();
    writing = new Set(ids);
    const results = await Promise.all(ids.map(async (id) => {
      try {
        return await save(id);
      } catch (cause) {
        return cause instanceof Error && cause.message ? cause.message : 'Opslaan lukt niet.';
      }
    }));
    let failure: string | null = null;
    ids.forEach((id, i) => {
      // Not in `writing` any more: the row was deleted meanwhile.
      if (!results[i] || !writing.has(id)) return;
      failure ??= results[i];
      waiting.add(id);
    });
    return failure;
  }

  return {
    touch(id: string) { waiting.add(id); },
    /** A row that no longer exists must not be written back. */
    forget(id: string) { waiting.delete(id); writing.delete(id); },
    pending: () => [...waiting],
    /** Writes what waits. Returns the first problem; those rows keep waiting. */
    async flush(): Promise<string | null> {
      // One round at a time: two writes of one row could land in the wrong order.
      while (running) await running;
      if (waiting.size === 0) return null;
      running = round();
      try {
        return await running;
      } finally {
        running = null;
      }
    },
  };
}
