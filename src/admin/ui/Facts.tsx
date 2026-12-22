// Short facts in a row: "Rijssen · 80 gasten · 200 cocktails". The dot belongs
// to the fact after it and is cut off at the start of a line, so a wrapped row
// never begins or ends with one.

import type { ReactNode } from 'react';

export function Facts({ items }: { items: ReactNode[] }) {
  return (
    <span className="block overflow-hidden">
      <span className="-ml-4 flex flex-wrap">
        {items.filter(Boolean).map((item, i) => (
          <span key={i} className="relative min-w-0 max-w-full break-words pl-4 before:absolute before:left-1.5 before:content-['·']">
            {item}
          </span>
        ))}
      </span>
    </span>
  );
}
