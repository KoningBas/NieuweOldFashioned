import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '../../shared/lib/supabase';
import { IdleWarning } from './IdleWarning';
import { clearActivity, useIdleLogout } from './useIdleLogout';

type AuthStatus = 'loading' | 'signed-out' | 'unauthorized' | 'admin';

interface AuthContextValue {
  status: AuthStatus;
  session: Session | null;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [session, setSession] = useState<Session | null>(null);

  async function evaluateSession(nextSession: Session | null) {
    if (!nextSession) {
      setSession(null);
      setStatus('signed-out');
      return;
    }
    setSession(nextSession);
    const { data, error } = await supabase
      .from('admin_users')
      .select('id')
      .eq('user_id', nextSession.user.id)
      .maybeSingle();
    if (error || !data) {
      setStatus('unauthorized');
    } else {
      setStatus('admin');
    }
  }

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => evaluateSession(data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      evaluateSession(nextSession);
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  const signOut = useCallback(async () => {
    clearActivity();
    await supabase.auth.signOut();
  }, []);

  // Two hours of nothing signs the session out; the warning appears a minute
  // before that, so nobody loses half-typed work without a say in it.
  const { warningMsLeft, keepAlive } = useIdleLogout(status === 'admin', signOut);

  return (
    <AuthContext.Provider value={{ status, session, signOut }}>
      {children}
      {warningMsLeft !== null && (
        <IdleWarning msLeft={warningMsLeft} onStay={keepAlive} onSignOut={() => void signOut()} />
      )}
    </AuthContext.Provider>
  );
}
