// What the Inpakken screen shows per job: does this still have to go into the
// van, and how soon.

import { daysUntil, isDead, PACKING_HORIZON_DAYS, whenLabel } from '../../shared/lib/workflow';
import type { QuoteRequest } from '../../shared/types/db';
import { groupByWhen, type JobGroup, type Progress } from './today';

/** The crates go in the day before or on the day itself. */
const PACK_SOON_DAYS = 1;

type Job = Pick<QuoteRequest, 'status' | 'event_date'>;

export interface PackingGroups<J> {
  ahead: JobGroup<J>[];
  /** Yesterday's: an evening runs past midnight, and the van still comes back. */
  past: J[];
}

/** Soonest first, without the jobs that were called off. */
export function packingGroups<J extends Job>(jobs: J[], now: Date): PackingGroups<J> {
  const live = jobs.filter((j) => !isDead(j.status)).sort((a, b) => a.event_date.localeCompare(b.event_date));
  return {
    ahead: groupByWhen(live.filter((j) => daysUntil(j.event_date, now) >= 0), now),
    past: live.filter((j) => daysUntil(j.event_date, now) < 0),
  };
}

export function isPacked(packing: Progress | null): boolean {
  return packing !== null && packing.total > 0 && packing.checked >= packing.total;
}

/** Days left, and whether that is little for what still has to happen. */
export function packingDeadline(job: Pick<Job, 'event_date'>, packing: Progress | null, now: Date) {
  const days = daysUntil(job.event_date, now);
  // Without a list there is shopping to do; with one it is only loading.
  const margin = packing && packing.total > 0 ? PACK_SOON_DAYS : PACKING_HORIZON_DAYS;
  return {
    label: days < 0 ? 'gisteren' : whenLabel(days),
    urgent: days >= 0 && days <= margin && !isPacked(packing),
  };
}
