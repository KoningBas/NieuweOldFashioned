import { useEffect, useId, useState, type FormEvent } from 'react';
import { supabase } from '../../shared/lib/supabase';
import { IconEye, IconEyeOff } from '../components/icons';
import {
  attemptsLeft, clearLockout, formatCountdown, lockMsLeft, readLockout, registerFailure,
  type LockoutState,
} from './lockout';

export function Login() {
  const emailId = useId();
  const passwordId = useId();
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

  const inputCls =
    'h-12 w-full rounded-lg border border-line-strong bg-surface px-3.5 text-[0.9375rem] text-white transition-colors duration-150 placeholder:text-muted hover:border-white/25 focus:border-gold/50 focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-light focus-visible:outline-offset-2 disabled:opacity-50';

  return (
    <main className="flex min-h-screen items-center justify-center px-6 py-12">
      <div className="w-full max-w-[24rem]">
        <form
          onSubmit={handleSubmit}
          noValidate
          className="relative overflow-hidden rounded-2xl border border-line bg-surface-elevated p-7 shadow-pop sm:p-8"
        >
          {/* A single gold filament along the top edge: the one decoration on
              the screen, and the same accent the public site opens with. */}
          <span
            aria-hidden="true"
            className="absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-gold to-transparent"
          />

          <header className="mb-8 text-center">
            {/* The one screen where the display face carries the brand rather
                than labelling a task, so it keeps Bodoni. */}
            <h1 className="font-heading text-[1.625rem] leading-tight tracking-[0.01em] text-white">
              The Old Fashioned
            </h1>
            <p className="mt-2 text-[0.8125rem] uppercase tracking-[0.18em] text-muted">Beheer</p>
          </header>

          <div className="flex flex-col gap-5">
            <div className="flex flex-col gap-1.5">
              <label htmlFor={emailId} className="text-sm text-muted">E-mailadres</label>
              <input
                id={emailId}
                type="email"
                required
                autoFocus
                autoComplete="username"
                inputMode="email"
                spellCheck={false}
                disabled={locked}
                aria-invalid={error ? true : undefined}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={inputCls}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor={passwordId} className="text-sm text-muted">Wachtwoord</label>
              <div className="relative">
                <input
                  id={passwordId}
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  disabled={locked}
                  aria-invalid={error ? true : undefined}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={`${inputCls} pr-12`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  disabled={locked}
                  aria-pressed={showPassword}
                  aria-controls={passwordId}
                  aria-label={showPassword ? 'Wachtwoord verbergen' : 'Wachtwoord tonen'}
                  title={showPassword ? 'Wachtwoord verbergen' : 'Wachtwoord tonen'}
                  className="absolute inset-y-0 right-0 inline-flex w-12 items-center justify-center rounded-r-lg text-muted transition-colors duration-150 hover:text-white disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-light focus-visible:-outline-offset-2"
                >
                  {showPassword ? <IconEyeOff size={19} /> : <IconEye size={19} />}
                </button>
              </div>
            </div>
          </div>

          {/* One region for every message the form can produce, so a screen
              reader hears the lockout the same way it hears a wrong password. */}
          <div aria-live="polite" className="empty:hidden">
            {locked ? (
              <p className="mt-5 rounded-lg border border-danger/30 bg-danger/10 px-4 py-3 text-sm leading-relaxed text-danger">
                Te veel mislukte pogingen. Probeer het over{' '}
                <span className="font-medium tabular-nums">{formatCountdown(msLeft)}</span> opnieuw.
              </p>
            ) : error ? (
              <p role="alert" className="mt-5 rounded-lg border border-danger/30 bg-danger/10 px-4 py-3 text-sm leading-relaxed text-danger">
                {error}
                {warnAttempts && (
                  <span className="mt-1 block text-danger/85">
                    Nog {left} {left === 1 ? 'poging' : 'pogingen'} voordat het formulier op slot gaat.
                  </span>
                )}
              </p>
            ) : null}
          </div>

          <button
            type="submit"
            disabled={submitting || locked}
            className="mt-7 h-12 w-full rounded-lg bg-gold text-[0.9375rem] font-medium text-surface transition-colors duration-200 hover:bg-gold-light disabled:cursor-not-allowed disabled:border disabled:border-line-strong disabled:bg-surface disabled:text-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-light focus-visible:outline-offset-2"
          >
            {submitting ? 'Bezig met inloggen' : 'Inloggen'}
          </button>
        </form>
      </div>
    </main>
  );
}
