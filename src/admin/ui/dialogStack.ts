// Which dialog is on top. A modal <dialog> sits in the browser's top layer, so
// anything that must stay visible and clickable above it has to render inside.

import { useSyncExternalStore } from 'react';

let stack: HTMLDialogElement[] = [];
const listeners = new Set<() => void>();

function update(next: HTMLDialogElement[]) {
  stack = next;
  listeners.forEach((run) => run());
}

export function pushDialog(el: HTMLDialogElement) {
  update([...stack.filter((d) => d !== el), el]);
}

export function popDialog(el: HTMLDialogElement) {
  update(stack.filter((d) => d !== el));
}

/** The open dialogs from this one up, this one first. */
export function dialogsFrom(el: HTMLDialogElement): HTMLDialogElement[] {
  const i = stack.indexOf(el);
  return i < 0 ? [] : stack.slice(i);
}

function subscribe(run: () => void) {
  listeners.add(run);
  return () => { listeners.delete(run); };
}

export function useTopDialog(): HTMLDialogElement | null {
  return useSyncExternalStore(subscribe, () => stack[stack.length - 1] ?? null);
}
