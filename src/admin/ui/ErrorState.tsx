import type { ReactNode } from 'react';
import { IconAlert } from '../components/icons';
import { useOnline } from '../lib/useOnline';
import { Button } from './Button';

interface Props {
  onRetry: () => void;
  /** What did not load: "Aanvragen laden lukt niet". */
  title?: string;
  children?: ReactNode;
  busy?: boolean;
}

export function ErrorState({ onRetry, title = 'Laden lukt niet', children, busy }: Props) {
  const online = useOnline();
  return (
    <div role="alert" className="flex flex-col items-start gap-1 rounded-card border border-line px-4 py-5 md:px-6">
      <p className="flex items-center gap-2 text-body font-medium text-ink">
        <IconAlert size={20} className="shrink-0 text-danger" />{title}
      </p>
      <div className="max-w-prose text-body text-prose">
        {children ?? (online
          ? 'De server gaf geen antwoord. Probeer het opnieuw.'
          : 'Je bent offline. Zodra je weer verbinding hebt, laadt dit vanzelf.')}
      </div>
      <Button className="mt-3" onClick={onRetry} busy={busy}>Opnieuw proberen</Button>
    </div>
  );
}
