import { useState, type FormEvent } from 'react';
import { supabase } from '../../shared/lib/supabase';
import { INPUT_CLS } from '../components/Form';

export function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
    if (signInError) setError('Onjuiste inloggegevens. Probeer het opnieuw.');
    setSubmitting(false);
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-6 py-12">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm rounded-2xl border border-line bg-surface-elevated p-8 shadow-pop"
      >
        {/* The one screen where the display face carries the brand rather than
            labelling a task, so it keeps Bodoni. */}
        <h1 className="mb-8 text-balance text-center font-heading text-[1.75rem] leading-snug">
          The Old Fashioned &mdash; Beheer
        </h1>

        <div className="flex flex-col gap-5">
          <label className="flex flex-col gap-1.5">
            <span className="text-sm text-muted">E-mailadres</span>
            <input
              type="email"
              required
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={INPUT_CLS}
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm text-muted">Wachtwoord</span>
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={INPUT_CLS}
            />
          </label>
        </div>

        {error && (
          <p role="alert" className="mt-5 rounded-lg border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="mt-7 h-12 w-full rounded-lg bg-gold text-[0.9375rem] font-medium text-surface transition-colors duration-200 hover:bg-gold-light disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-light focus-visible:outline-offset-2"
        >
          {submitting ? 'Bezig...' : 'Inloggen'}
        </button>
      </form>
    </div>
  );
}
