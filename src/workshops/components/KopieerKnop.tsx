import { useEffect, useRef, useState } from 'react';
import { Button } from '../../shared/components/Button';

const LABEL = {
  rust: 'Kopieer aanvraag als tekst',
  gelukt: 'Gekopieerd',
  mislukt: 'Kopiëren lukt niet',
};

/** The way out for a guest without a mail program. */
export function KopieerKnop({ tekst }: { tekst: string }) {
  const [status, setStatus] = useState<keyof typeof LABEL>('rust');
  const timer = useRef<number>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  async function kopieer() {
    try {
      await navigator.clipboard.writeText(tekst);
      setStatus('gelukt');
    } catch {
      setStatus('mislukt');
    }
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setStatus('rust'), 2500);
  }

  return (
    <>
      <Button variant="ghost" size="sm" onClick={kopieer}>{LABEL[status]}</Button>
      <span role="status" className="sr-only">{status !== 'rust' && LABEL[status]}</span>
    </>
  );
}
