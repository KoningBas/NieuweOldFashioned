import { useCallback, useEffect, useRef, useState } from 'react';

/** Under the fixed header does not count as in view. */
const HEADER_HEIGHT = 80;
function isInView(el: Element): boolean {
  const { top, bottom } = el.getBoundingClientRect();
  return top >= HEADER_HEIGHT && bottom <= window.innerHeight;
}

/** The first field with a mistake, or the button in the group that has one. */
function focusFirstError(root: HTMLElement) {
  const found = root.querySelector<HTMLElement>('[aria-invalid="true"], [data-invalid]');
  const target = found?.matches('[data-invalid]') ? (found.querySelector('button') ?? found) : found;
  target?.focus({ preventScroll: true });
  if (target && !isInView(target)) target.scrollIntoView({ block: 'center' });
}

/**
 * Moves the focus in a form with steps once the next screen is drawn: to its
 * title, or to the first mistake. `formRef` goes on the element around the step
 * indicator and the form, `titleRef` on the title of the current screen.
 */
export function useFormFocus() {
  const formRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  /** A new object each time, so asking twice for the same thing works. */
  const [focus, setFocus] = useState<{ on: 'title' | 'error' } | null>(null);

  useEffect(() => {
    if (focus === null || !formRef.current) return;
    if (focus.on === 'error') {
      focusFirstError(formRef.current);
      return;
    }
    titleRef.current?.focus({ preventScroll: true });
    if (titleRef.current && !isInView(titleRef.current)) formRef.current.scrollIntoView();
  }, [focus]);

  const moveFocus = useCallback((on: 'title' | 'error') => setFocus({ on }), []);
  return { formRef, titleRef, moveFocus };
}
