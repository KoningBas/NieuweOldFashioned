// Changes waiting to be written, per row and per field. Kept apart from React so
// the promises "what failed is tried again" and "newer wins" can be tested.

/** This edit can never be stored any more. It is dropped, and the save itself
 *  has told the user. */
export const REFUSED = Symbol('refused');

/** Null when it worked, or the message to show when it did not. */
export type SaveOutcome = string | null | typeof REFUSED;

/** Writes these fields of one row. */
export type SaveRow<E extends object> = (id: string, edit: Partial<E>) => Promise<SaveOutcome>;

export interface RowQueue<E extends object> {
  /** A field set to undefined holds nothing that can be stored: it drops out. */
  touch: (id: string, edit: Partial<E>) => void;
  /** A row that no longer exists must not be written back. */
  forget: (id: string) => void;
  clear: () => void;
  pending: () => string[];
  /** Something waits or is on its way. */
  busy: () => boolean;
  /** What is not stored yet, to lay over a row that was just read. */
  edits: (id: string) => Partial<E>;
  /** Writes what waits. Returns the first problem; those rows keep waiting.
   *  REFUSED when that is all that went wrong. */
  flush: () => Promise<SaveOutcome>;
}

export function createRowQueue<E extends object>(save: SaveRow<E>): RowQueue<E> {
  const waiting = new Map<string, Partial<E>>();
  let writing = new Map<string, Partial<E>>();
  let running: Promise<SaveOutcome> | null = null;

  function put(id: string, edit: Partial<E>) {
    const fields = Object.entries(edit).filter(([, value]) => value !== undefined);
    if (fields.length > 0) waiting.set(id, Object.fromEntries(fields) as Partial<E>);
    else waiting.delete(id);
  }

  async function round(): Promise<SaveOutcome> {
    const batch = [...waiting];
    waiting.clear();
    writing = new Map(batch);
    const results = await Promise.all(batch.map(async ([id, edit]) => {
      try {
        return await save(id, edit);
      } catch (cause) {
        return cause instanceof Error && cause.message ? cause.message : 'Opslaan lukt niet.';
      }
    }));
    let failure: string | null = null;
    batch.forEach(([id, edit], i) => {
      // Not in `writing` any more: the row was deleted meanwhile.
      const result = results[i];
      if (result === null || result === REFUSED || !writing.has(id)) return;
      failure ??= result;
      put(id, { ...edit, ...waiting.get(id) });
    });
    writing.clear();
    return failure ?? (results.includes(REFUSED) ? REFUSED : null);
  }

  return {
    touch(id, edit) { put(id, { ...waiting.get(id), ...edit }); },
    forget(id) { waiting.delete(id); writing.delete(id); },
    clear() { waiting.clear(); writing.clear(); },
    pending: () => [...waiting.keys()],
    busy: () => waiting.size > 0 || writing.size > 0,
    edits: (id) => ({ ...writing.get(id), ...waiting.get(id) } as Partial<E>),
    async flush() {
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
