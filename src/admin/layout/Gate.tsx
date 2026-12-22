// Decides what you see before the app itself. AuthProvider reports a failed
// admin check as "unauthorized", also when the connection was the problem; this
// tells the two apart. Display only: what you may read is up to the database.

import { useEffect, useState, type ReactNode } from 'react';
import { supabase } from '../../shared/lib/supabase';
import { useAuth } from '../auth/AuthProvider';
import { Login } from '../auth/Login';
import { useOnline } from '../lib/useOnline';
import { Button } from '../ui/Button';
import { Spinner } from '../ui/Spinner';
import { Message } from './Message';

/** Longer than this and it is a connection problem, not a slow one. */
const PATIENCE_MS = 10_000;

/** supabase-js keeps the session here until it is signed out or refused. */
function hasStoredSession(): boolean {
  try {
    return Object.keys(localStorage).some((key) => /^sb-.+-auth-token$/.test(key));
  } catch {
    return false;
  }
}

function usePatience(waiting: boolean): boolean {
  const [ranOut, setRanOut] = useState(false);
  useEffect(() => {
    if (!waiting) return;
    const timer = window.setTimeout(() => setRanOut(true), PATIENCE_MS);
    return () => { window.clearTimeout(timer); setRanOut(false); };
  }, [waiting]);
  return ranOut;
}

type Verdict = 'checking' | 'denied' | 'unreachable' | 'allowed';

/** Asks once more whether this user is an admin, and keeps the reason. */
function useVerdict(userId: string | null): Verdict {
  const [verdict, setVerdict] = useState<Verdict>('checking');
  useEffect(() => {
    if (!userId) return;
    let alive = true;
    void supabase.from('admin_users').select('id').eq('user_id', userId).maybeSingle().then(({ data, error }) => {
      if (alive) setVerdict(error ? 'unreachable' : data ? 'allowed' : 'denied');
    });
    return () => { alive = false; setVerdict('checking'); };
  }, [userId]);
  return verdict;
}

export function Gate({ children, onRetry }: { children: ReactNode; onRetry: () => void }) {
  const { status, session, signOut } = useAuth();
  const online = useOnline();
  const refused = status === 'unauthorized';
  const verdict = useVerdict(refused && online ? session?.user.id ?? null : null);
  const ranOut = usePatience(status === 'loading' || (refused && verdict === 'checking'));
  const cameBack = refused && verdict === 'allowed';

  useEffect(() => { if (cameBack) onRetry(); }, [cameBack, onRetry]);

  if (status === 'admin') return children;
  if (status === 'signed-out' && (online || !hasStoredSession())) return <Login />;
  if (!online || ranOut || (refused && verdict === 'unreachable')) return <NoConnection onRetry={onRetry} />;

  if (refused && verdict === 'denied') {
    return (
      <Message fullPage title="Geen toegang" action={<Button onClick={() => void signOut()}>Uitloggen</Button>}>
        Je bent ingelogd, maar je bent niet geautoriseerd als beheerder.
      </Message>
    );
  }
  return (
    <main role="status" aria-label="Laden" className="flex min-h-dvh items-center justify-center text-muted">
      <Spinner size={28} />
    </main>
  );
}

function NoConnection({ onRetry }: { onRetry: () => void }) {
  const online = useOnline();
  useEffect(() => {
    window.addEventListener('online', onRetry);
    return () => window.removeEventListener('online', onRetry);
  }, [onRetry]);

  return (
    <Message fullPage title="Geen verbinding" action={<Button variant="primary" onClick={onRetry}>Opnieuw proberen</Button>}>
      {online
        ? 'De server geeft geen antwoord. Controleer je internet en probeer het opnieuw.'
        : 'Je bent offline. Zodra je weer verbinding hebt, gaat de app vanzelf verder.'}
    </Message>
  );
}
