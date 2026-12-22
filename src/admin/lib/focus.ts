/** Focus goes with a control that disappears. Give it a place to go on from,
 *  but never take it from somewhere the user went meanwhile. */
export function catchFocus(find: () => HTMLElement | null | undefined) {
  requestAnimationFrame(() => {
    // A closing dialog fades out, and its button stays active until it is gone.
    const active = document.activeElement;
    if (!active || active === document.body || active.closest('dialog:not([open])')) find()?.focus({ preventScroll: true });
  });
}

export const pageTitle = () => document.querySelector<HTMLElement>('main h1');
