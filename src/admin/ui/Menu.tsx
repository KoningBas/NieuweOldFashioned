// A button with more actions behind it. The list opens in the top layer, so a
// scrolling panel or a sheet never cuts it off.

import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { IconChevronDown, IconMore } from '../components/icons';
import { buttonClass, type IconType } from './Button';
import { IconButton } from './IconButton';

export interface MenuItem {
  label: string;
  icon?: IconType;
  onSelect: () => void;
  tone?: 'neutral' | 'danger';
  disabled?: boolean;
}

interface Props {
  label: string;
  items: MenuItem[];
  /** Show the label on the button. Without it the button is three dots.
   *  `wide`: three dots below 768, the label from there. */
  showLabel?: boolean | 'wide';
  icon?: IconType;
  disabled?: boolean;
}

const EDGE = 8;

export function Menu({ label, items, showLabel = false, icon: Icon = IconMore, disabled }: Props) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);

  function close(refocus: boolean) {
    setOpen(false);
    if (refocus) trigger.current?.focus();
  }

  useLayoutEffect(() => {
    const el = list.current;
    const anchor = trigger.current?.getBoundingClientRect();
    if (!open || !el || !anchor) return;
    el.showPopover?.();
    const below = anchor.bottom + 4;
    const fits = below + el.offsetHeight <= window.innerHeight - EDGE;
    el.style.top = `${fits ? below : Math.max(EDGE, anchor.top - 4 - el.offsetHeight)}px`;
    el.style.left = `${Math.min(window.innerWidth - el.offsetWidth - EDGE, Math.max(EDGE, anchor.right - el.offsetWidth))}px`;
    el.querySelector<HTMLElement>('[role="menuitem"]:not(:disabled)')?.focus({ preventScroll: true });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: PointerEvent) {
      const target = e.target as Node;
      if (!list.current?.contains(target) && !trigger.current?.contains(target)) setOpen(false);
    }
    // The list is placed once; when the page moves under it, it goes.
    function onMove(e: Event) { if (e.target !== list.current) setOpen(false); }
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('scroll', onMove, true);
    window.addEventListener('resize', onMove);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('scroll', onMove, true);
      window.removeEventListener('resize', onMove);
    };
  }, [open]);

  function onListKey(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      // Prevented, so a sheet around the menu stays open.
      e.preventDefault();
      e.stopPropagation();
      close(true);
      return;
    }
    if (e.key === 'Tab') { setOpen(false); return; }
    const entries = [...(list.current?.querySelectorAll<HTMLElement>('[role="menuitem"]:not(:disabled)') ?? [])];
    const i = entries.indexOf(document.activeElement as HTMLElement);
    let next = -1;
    if (e.key === 'ArrowDown') next = (i + 1) % entries.length;
    else if (e.key === 'ArrowUp') next = (i - 1 + entries.length) % entries.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = entries.length - 1;
    else if (e.key.length === 1 && e.key !== ' ') {
      const after = [...entries.slice(i + 1), ...entries.slice(0, i + 1)];
      const hit = after.find((el) => el.textContent?.trim().toLowerCase().startsWith(e.key.toLowerCase()));
      next = hit ? entries.indexOf(hit) : -1;
    }
    if (next < 0) return;
    e.preventDefault();
    entries[next].focus();
  }

  const triggerProps = {
    ref: trigger,
    disabled,
    'aria-haspopup': 'menu' as const,
    'aria-expanded': open,
    'aria-controls': open ? id : undefined,
    onClick: () => setOpen((o) => !o),
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      e.preventDefault();
      setOpen(true);
    },
  };

  return (
    <>
      {showLabel ? (
        <button
          type="button"
          {...triggerProps}
          className={`${buttonClass('secondary')} ${showLabel === 'wide' ? 'max-md:w-11 max-md:px-0' : ''}`}
        >
          {showLabel === 'wide' && <Icon size={20} className="shrink-0 md:hidden" />}
          <span className={showLabel === 'wide' ? 'sr-only md:not-sr-only' : ''}>{label}</span>
          <IconChevronDown size={18} className={`shrink-0 text-prose ${showLabel === 'wide' ? 'max-md:hidden' : ''}`} />
        </button>
      ) : (
        <IconButton label={label} icon={Icon} {...triggerProps} />
      )}
      {open && (
        <div
          ref={list}
          id={id}
          role="menu"
          tabIndex={-1}
          aria-label={label}
          popover="manual"
          onKeyDown={onListKey}
          onBlur={(e) => {
            const to = e.relatedTarget;
            if (to && !e.currentTarget.contains(to) && to !== trigger.current) setOpen(false);
          }}
          className="fixed inset-auto z-50 m-0 max-h-[80dvh] min-w-48 max-w-xs overflow-y-auto rounded-field border border-line bg-surface-raised p-1 text-ink shadow-pop"
        >
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              tabIndex={-1}
              disabled={item.disabled}
              onClick={() => { close(true); item.onSelect(); }}
              className={`flex min-h-11 w-full items-center gap-3 rounded-control px-3 py-2 text-left text-body transition-colors duration-fast hover:bg-line focus:bg-line focus-visible:-outline-offset-2 disabled:pointer-events-none disabled:text-muted ${
                item.tone === 'danger' ? 'text-danger' : ''
              }`}
            >
              {item.icon && <item.icon size={18} className="shrink-0" />}
              {item.label}
            </button>
          ))}
        </div>
      )}
    </>
  );
}
