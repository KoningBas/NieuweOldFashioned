// Tabs with their panel. Arrow keys move and select; Tab goes into the panel.

import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode } from 'react';

interface Props<T extends string> {
  label: string;
  items: readonly { id: T; label: string }[];
  value: T;
  onChange: (id: T) => void;
  /** Content of the selected tab. */
  children: ReactNode;
}

export function Tabs<T extends string>({ label, items, value, onChange, children }: Props<T>) {
  const base = useId();
  const list = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const strip = list.current;
    const tab = strip?.querySelector<HTMLElement>('[aria-selected="true"]');
    // Scrolls the strip only; scrollIntoView would also move the page.
    if (strip && tab && strip.scrollWidth > strip.clientWidth) {
      strip.scrollLeft = tab.offsetLeft - (strip.clientWidth - tab.offsetWidth) / 2;
    }
  }, [value]);

  function onKeyDown(e: KeyboardEvent) {
    const i = items.findIndex((t) => t.id === value);
    const last = items.length - 1;
    const next =
      e.key === 'ArrowRight' ? (i === last ? 0 : i + 1)
      : e.key === 'ArrowLeft' ? (i === 0 ? last : i - 1)
      : e.key === 'Home' ? 0
      : e.key === 'End' ? last
      : -1;
    if (next < 0) return;
    e.preventDefault();
    onChange(items[next].id);
    document.getElementById(`${base}-tab-${items[next].id}`)?.focus();
  }

  return (
    <>
      <div
        ref={list}
        role="tablist"
        aria-label={label}
        className="relative flex overflow-x-auto border-b border-line [scrollbar-width:none]"
      >
        {items.map((t) => {
          const active = t.id === value;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              id={`${base}-tab-${t.id}`}
              aria-selected={active}
              aria-controls={active ? `${base}-panel` : undefined}
              tabIndex={active ? 0 : -1}
              onKeyDown={onKeyDown}
              onClick={() => onChange(t.id)}
              className={`min-h-12 flex-auto whitespace-nowrap border-b-2 px-1 text-small transition-colors duration-fast focus-visible:-outline-offset-2 sm:flex-none sm:px-4 sm:text-body ${
                active ? 'border-gold font-semibold text-ink' : 'border-transparent font-medium text-prose hover:text-ink'
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>
      <div role="tabpanel" id={`${base}-panel`} aria-labelledby={`${base}-tab-${value}`} tabIndex={-1} className="pt-6 outline-none">
        {children}
      </div>
    </>
  );
}
