// The signs in the agenda and what they mean. Every sign has its own shape, so
// none of them depends on colour.

import type { CSSProperties } from 'react';
import { IconBlock } from '../icons';
import { KIND_LABELS, type EventKind } from './days';

const DOTS: Record<EventKind, string> = {
  booked: 'rounded-full bg-ok',
  quoted: 'rounded-full border-2 border-prose',
  lead: 'rotate-45 scale-90 bg-info',
};

export function KindDot({ kind }: { kind: EventKind }) {
  return <span aria-hidden="true" className={`inline-block h-2 w-2 shrink-0 ${DOTS[kind]}`} />;
}

/** Hatched, on top of the icon: a blocked day stands out from across the month. */
export const BLOCKED_PATTERN: CSSProperties = {
  backgroundImage:
    'repeating-linear-gradient(-45deg, transparent 0 6px, rgb(var(--c-ink) / 0.07) 6px 12px)',
};

export function Legend() {
  return (
    <ul aria-label="Legenda" className="flex flex-wrap gap-x-5 gap-y-1 text-small text-prose">
      {(Object.keys(KIND_LABELS) as EventKind[]).map((kind) => (
        <li key={kind} className="flex items-center gap-2"><KindDot kind={kind} />{KIND_LABELS[kind]}</li>
      ))}
      <li className="flex items-center gap-1.5"><IconBlock size={14} className="text-muted" />Geblokkeerd</li>
      <li className="flex items-center gap-2">
        <span aria-hidden="true" className="text-muted line-through">12</span>Gesloten
      </li>
    </ul>
  );
}
