// While a number field holds something that is not a number, the last good value
// keeps counting and nothing new is saved. This remembers which fields those are.

import { useState } from 'react';

export function useNumberDrafts() {
  const [broken, setBroken] = useState<ReadonlySet<string>>(new Set());

  return {
    any: broken.size > 0,
    /** What to hand to NumberField. */
    show: (key: string, value: number) => (broken.has(key) ? null : value),
    /** Passes a good value on to `accept`. */
    take(key: string, value: number | null, accept: (value: number) => void) {
      if (broken.has(key) !== (value === null)) {
        setBroken((prev) => {
          const next = new Set(prev);
          if (value === null) next.add(key); else next.delete(key);
          return next;
        });
      }
      if (value !== null) accept(value);
    },
    /** The fields of a row that is gone. */
    drop: (prefix: string) => setBroken((prev) => new Set([...prev].filter((key) => !key.startsWith(prefix)))),
    clear: () => setBroken(new Set()),
  };
}
