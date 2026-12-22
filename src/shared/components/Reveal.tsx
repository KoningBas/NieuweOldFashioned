import { useEffect, useRef, type ReactNode } from 'react';

/**
 * Lets a section fade in as it scrolls into view. The content is visible to
 * begin with: the observer only starts an animation, so no script, no observer
 * or reduced motion means no fade and never an empty section.
 */
export function Reveal({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || !('IntersectionObserver' in window)) return;

    let first = true;
    const observer = new IntersectionObserver(([entry]) => {
      // What is on screen when the page loads has been seen already.
      if (entry.isIntersecting && !first) el.classList.add('reveal-in');
      first = false;
      if (entry.isIntersecting) observer.disconnect();
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return <div ref={ref}>{children}</div>;
}
