// The one figure you need while working down a long tab: total, planned,
// packed. Stays at the top, where a phone's keyboard does not cover it.

import { useEffect, useRef, type ReactNode } from 'react';

let owner: HTMLElement | null = null;

export function StickyBar({ children, className = '' }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);

  // A focused field scrolls to below the bar instead of behind it.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const root = document.documentElement;
    const release = () => {
      if (owner !== el) return;
      owner = null;
      root.style.scrollPaddingTop = '';
    };
    const observer = new ResizeObserver(() => {
      if (el.offsetHeight === 0) { release(); return; }
      owner = el;
      root.style.scrollPaddingTop = `${el.offsetHeight + 16}px`;
    });
    observer.observe(el);
    return () => { observer.disconnect(); release(); };
  }, []);

  return (
    <div
      ref={ref}
      className={`sticky top-0 z-20 -mx-4 border-b border-line bg-surface px-4 pb-3 pt-[calc(env(safe-area-inset-top)+0.75rem)] md:-mx-6 md:px-6 lg:-mx-8 lg:px-8 ${className}`}
    >
      {children}
    </div>
  );
}
