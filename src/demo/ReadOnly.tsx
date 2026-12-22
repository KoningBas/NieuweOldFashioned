// Keeps the app of the example version readable and nothing more. One guard in
// front of every screen: fields are read-only, and whatever would change
// something answers with a message before the screen hears of it.

import { useEffect } from 'react';
import { useToast } from '../admin/ui/Toast';
import { REFUSED } from './server';

const FIELD = 'input, textarea, select, [role="switch"]';
/** Searching, choosing a view, and what a screen marks as free itself. */
const FREE = '[role="search"], [role="radiogroup"], [data-demo-free]';
/** Buttons that only open something, whatever their text says. */
const OPENS = '[aria-expanded], [aria-haspopup], [role="tab"]';

const WRITES = [
  /(^|\s)(aan)?maken( voor .+)?$/i,
  /(^|\s)(toevoegen|verwijderen|blokkeren|opheffen|opslaan|vastleggen)$/i,
  /^(nieuw pakket|nieuwe (cocktail|versie)|bijwerken|verdeel gelijk)$/i,
  /^(zet op .+|heropenen|offerte is verstuurd|markeren als verstuurd|klant (akkoord|wijst af))$/i,
  /^(gebeld|gemaild|whatsapp|notitie)$/i,
];
export const isWriteLabel = (label: string) => WRITES.some((pattern) => pattern.test(label.trim()));

/** Every action in a menu changes a status, and every form saves. */
function writes(button: HTMLButtonElement): boolean {
  if (button.closest(FREE) || button.matches(OPENS)) return false;
  return button.type === 'submit' || button.matches('[role="menuitem"]')
    || isWriteLabel(button.getAttribute('aria-label') ?? button.textContent ?? '');
}

const isText = (field: Element): field is HTMLInputElement | HTMLTextAreaElement =>
  field instanceof HTMLTextAreaElement || (field instanceof HTMLInputElement && !['checkbox', 'radio'].includes(field.type));

function lockedField(target: EventTarget | null): Element | null {
  const field = target instanceof Element ? target.closest(FIELD) : null;
  return field && !field.closest(FREE) ? field : null;
}

function lock(root: ParentNode) {
  root.querySelectorAll(FIELD).forEach((field) => {
    if (field.closest(FREE)) return;
    if (isText(field)) {
      if (!field.readOnly) field.readOnly = true;
    } else if (field.getAttribute('aria-readonly') !== 'true') field.setAttribute('aria-readonly', 'true');
  });
}

function guard(say: () => void): () => void {
  function refuse(e: Event) {
    e.preventDefault();
    e.stopPropagation();
    if (!(e instanceof KeyboardEvent && e.repeat)) say();
  }

  function onClick(e: MouseEvent) {
    const target = e.target as Element;
    const button = target.closest('button');
    const labelled = target.closest('label')?.control ?? null;
    const field = lockedField(target);
    if (button && writes(button)) refuse(e);
    else if (field && isText(field)) say();
    else if (field) refuse(e);
    // The row around a tick box. A label of another field passes the tap on.
    else if (labelled instanceof HTMLInputElement && labelled.type === 'checkbox' && lockedField(labelled)) refuse(e);
    // A locked list lets the tap through to its frame (app.css), because
    // stopping the tap itself does not keep every phone from opening it.
    else if (target.querySelector(':scope > select[aria-readonly="true"]')) say();
  }

  function onKeyDown(e: KeyboardEvent) {
    const field = lockedField(e.target);
    if (!field || e.altKey || ['Tab', 'Escape', 'Shift', 'Control', 'Meta', 'Alt'].includes(e.key)) return;
    if (e.ctrlKey || e.metaKey) {
      if (['v', 'x'].includes(e.key.toLowerCase())) refuse(e);
      return;
    }
    if (field instanceof HTMLSelectElement) refuse(e);
    // Moving through the text stays possible. Tick boxes and switches answer to
    // the click that follows.
    else if (isText(field) && (e.key.length === 1 || ['Enter', 'Backspace', 'Delete'].includes(e.key))) refuse(e);
  }

  const onSubmit = (e: SubmitEvent) => {
    if (!(e.target as Element).closest(FREE)) refuse(e);
  };

  // What still opens a locked list, such as a screen reader, changes nothing.
  const chosen = new WeakMap<Element, number>();
  const onFocus = (e: FocusEvent) => {
    if (e.target instanceof HTMLSelectElement) chosen.set(e.target, e.target.selectedIndex);
  };
  const onSelect = (e: Event) => {
    const field = lockedField(e.target);
    if (!(field instanceof HTMLSelectElement)) return;
    field.selectedIndex = chosen.get(field) ?? field.selectedIndex;
    e.stopPropagation();
    if (e.type === 'change') say();
  };

  lock(document);
  const observer = new MutationObserver(() => lock(document));
  observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['readonly', 'type'] });
  const listeners = new AbortController();
  // On window and on the way down: before React and before the page's own.
  const options = { capture: true, signal: listeners.signal };
  window.addEventListener('click', onClick, options);
  window.addEventListener('keydown', onKeyDown, options);
  window.addEventListener('submit', onSubmit, options);
  window.addEventListener('focusin', onFocus, options);
  window.addEventListener('input', onSelect, options);
  window.addEventListener('change', onSelect, options);
  return () => { observer.disconnect(); listeners.abort(); };
}

export function ReadOnly() {
  const toast = useToast();
  useEffect(() => guard(() => toast.info(REFUSED)), [toast]);
  return null;
}
