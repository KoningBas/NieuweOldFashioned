import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { supabase } from '../../shared/lib/supabase';
import { IconAlert, IconEye, IconEyeOff } from '../components/icons';
import { Button } from '../ui/Button';
import { CONTROL_CLS, controlBorder, Field } from '../ui/Field';
import { IconButton } from '../ui/IconButton';
import { TextField } from '../ui/TextField';
import {
  attemptsLeft, clearLockout, formatCountdown, lockMsLeft, readLockout, registerFailure,
  type LockoutState,
} from './lockout';

export function Login() {
  const emailRef = useRef<HTMLInputElement>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [lockout, setLockout] = useState<LockoutState>(() => readLockout());
  const [msLeft, setMsLeft] = useState(() => lockMsLeft(readLockout()));

  const locked = msLeft > 0;
  const left = attemptsLeft(lockout);
  // Only worth saying once the allowance is nearly gone.
  const warnAttempts = !locked && lockout.fails > 0 && left <= 2;

  useEffect(() => { emailRef.current?.focus(); }, []);

  // The countdown ticks only while the form is closed; an open form runs no timer.
  useEffect(() => {
    if (!locked) return;
    const timer = window.setInterval(() => {
      const next = lockMsLeft(lockout);
      setMsLeft(next);
      if (next === 0) setLockout(readLockout());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [locked, lockout]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (locked || submitting) return;
    if (!email.trim() || !password) {
      setError('Vul een e-mailadres en een wachtwoord in.');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
      if (signInError) {
        // One message for a wrong address and a wrong password alike, so the
        // form never confirms which addresses exist.
        setError('E-mailadres of wachtwoord klopt niet.');
        setPassword('');
        const next = registerFailure();
        setLockout(next);
        setMsLeft(lockMsLeft(next));
      } else {
        clearLockout();
      }
    } catch {
      setError('Geen verbinding met de server. Controleer je internet en probeer opnieuw.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-12">
      <form onSubmit={handleSubmit} noValidate className="flex w-full max-w-sm flex-col gap-5">
        <header className="mb-3">
          {/* Before you are in, the brand says whose app this is. */}
          <h1 className="font-heading text-display">The Old Fashioned</h1>
          <p className="mt-1 text-body text-prose">Dit is een voorbeeldversie: elk e-mailadres en wachtwoord werkt.</p>
        </header>

        <TextField
          ref={emailRef}
          label="E-mailadres"
          type="email"
          required
          autoComplete="username"
          inputMode="email"
          autoCapitalize="none"
          spellCheck={false}
          disabled={locked}
          value={email}
          onChange={setEmail}
        />

        <Field label="Wachtwoord">
          {(control) => (
            <span className="relative flex items-center">
              <input
                {...control}
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                disabled={locked}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={`h-11 pr-12 ${CONTROL_CLS} ${controlBorder(false)}`}
              />
              <IconButton
                label={showPassword ? 'Wachtwoord verbergen' : 'Wachtwoord tonen'}
                icon={showPassword ? IconEyeOff : IconEye}
                aria-pressed={showPassword}
                aria-controls={control.id}
                disabled={locked}
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-0"
              />
            </span>
          )}
        </Field>

        {/* One region for every message the form can produce, so a screen reader
            hears the lockout the same way it hears a wrong password. */}
        <div aria-live="polite" className="empty:hidden">
          {locked ? (
            <Problem>
              Te veel mislukte pogingen. Probeer het over{' '}
              <strong className="font-semibold">{formatCountdown(msLeft)}</strong> opnieuw.
            </Problem>
          ) : error ? (
            <Problem alert>
              {error}
              {warnAttempts && <> Nog {left} {left === 1 ? 'poging' : 'pogingen'} voordat het formulier op slot gaat.</>}
            </Problem>
          ) : null}
        </div>

        <Button type="submit" variant="primary" size="lg" busy={submitting} disabled={locked} className="mt-1 w-full">
          {submitting ? 'Bezig met inloggen' : 'Inloggen'}
        </Button>
      </form>
    </main>
  );
}

function Problem({ alert = false, children }: { alert?: boolean; children: ReactNode }) {
  return (
    <p role={alert ? 'alert' : undefined} className="flex items-start gap-2 text-body text-danger">
      <IconAlert size={20} className="mt-0.5 shrink-0" />
      <span className="min-w-0">{children}</span>
    </p>
  );
}
