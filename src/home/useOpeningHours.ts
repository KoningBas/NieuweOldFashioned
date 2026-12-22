import { useEffect, useState } from 'react';
import { fetchOpeningHours } from '../shared/lib/data';
import { FALLBACK_HOURS, isComplete, type DayHours } from '../shared/lib/openingHours';

/** The hours from the database, or the fixed ones for as long as it has no complete answer. */
export function useOpeningHours(): DayHours[] {
  const [hours, setHours] = useState<DayHours[]>(FALLBACK_HOURS);

  useEffect(() => {
    let gone = false;
    fetchOpeningHours()
      .then((days) => {
        if (!gone && isComplete(days)) setHours(days);
      })
      .catch((err) => {
        console.warn('Openingstijden laden mislukt, vaste tijden blijven staan', err);
      });
    return () => {
      gone = true;
    };
  }, []);

  return hours;
}
