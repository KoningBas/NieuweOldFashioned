import { Button } from './Button';
import { ContactText } from './ContactText';

/** Takes the place of something that did not load: what is missing, how to reach us, and a second try. */
export function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div role="alert" className="rounded-card border border-line bg-surface-elevated/40 p-4 md:p-6">
      <p className="mb-4 text-base leading-[1.6] text-prose">
        <ContactText>{message}</ContactText>
      </p>
      <Button variant="ghost" size="sm" onClick={onRetry}>Opnieuw proberen</Button>
    </div>
  );
}
