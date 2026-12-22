import type { Progress } from '../lib/today';
import { ProgressBar } from '../ui/ProgressBar';
import { IconCheck } from './icons';

/** How far a job's packing list is, on a row about that job. */
export function PackingProgress({ packing }: { packing: Progress | null }) {
  if (!packing) return <>Nog geen paklijst</>;
  if (packing.total === 0) return <>Paklijst is leeg</>;
  if (packing.checked === packing.total) {
    return <span className="flex items-center gap-1.5 text-ok"><IconCheck size={16} />Ingepakt</span>;
  }
  return <ProgressBar label="Ingepakt" value={packing.checked} max={packing.total} />;
}
