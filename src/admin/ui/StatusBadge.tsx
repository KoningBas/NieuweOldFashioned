import { normalizeStatus, STATUS_LABELS, type CanonicalStatus } from '../../shared/lib/workflow';
import type { QuoteStatus } from '../../shared/types/db';

// Colour only groups: blue is new, green is on, red is off. The word says which.
const STYLES: Record<CanonicalStatus, string> = {
  new: 'text-info',
  reviewed: 'text-prose',
  quoted: 'text-ink',
  booked: 'text-ok',
  completed: 'text-ok',
  invoiced: 'text-ok',
  paid: 'text-ok',
  declined: 'text-danger',
  cancelled: 'text-danger',
};

export function StatusBadge({ status }: { status: QuoteStatus }) {
  const s = normalizeStatus(status);
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full border border-line bg-surface px-2.5 py-1 text-caption font-medium ${STYLES[s]}`}>
      {STATUS_LABELS[s]}
    </span>
  );
}
