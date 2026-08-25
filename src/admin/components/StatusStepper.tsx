// Where this job stands, and the one tap that moves it on.
//
// The old control was a badge plus a select in the page header, which meant the
// status was both the least visible thing on the screen and the easiest to
// forget. A track shows the whole chain at once: what is done, where you are,
// what is next. Steps you may not jump to stay visible but inert — the shape of
// the process is information too.

import { useEffect, useRef, useState } from 'react';
import { supabase } from '../../shared/lib/supabase';
import { logActivity } from '../lib/activity';
import { invalidateNavCounts } from '../layout/navCounts';
import {
  allowedTransitions, isDead, normalizeStatus, STATUS_CHAIN, STATUS_LABELS, STATUS_LABELS_SHORT,
} from '../../shared/lib/workflow';
import type { QuoteRequest, QuoteStatus } from '../../shared/types/db';

interface Props {
  request: QuoteRequest;
  onChanged: (status: QuoteStatus) => void;
  /** Bumped after a system log entry so the timeline can reload. */
  onLogged?: () => void;
}

export function StatusStepper({ request, onChanged, onLogged }: Props) {
  const [saving, setSaving] = useState<QuoteStatus | null>(null);
  const [error, setError] = useState<string | null>(null);

  const current = normalizeStatus(request.status);
  const targets = allowedTransitions(request.status);
  const dead = isDead(request.status);
  const currentIndex = STATUS_CHAIN.indexOf(current);
  const next = STATUS_CHAIN[currentIndex + 1];

  // On a phone the track is wider than the screen, and the step you are on is
  // the far right one by the time a job is paid. Centre it rather than leaving
  // the user to discover that the row scrolls.
  const trackRef = useRef<HTMLOListElement>(null);
  const currentRef = useRef<HTMLLIElement>(null);
  useEffect(() => {
    const track = trackRef.current;
    const step = currentRef.current;
    if (!track || !step) return;
    // scrollLeft rather than scrollIntoView: the latter drags the whole page.
    track.scrollLeft = step.offsetLeft - (track.clientWidth - step.clientWidth) / 2;
  }, [current]);

  async function change(to: QuoteStatus) {
    setSaving(to);
    setError(null);
    const { error: dbError } = await supabase.from('quote_requests').update({ status: to }).eq('id', request.id);
    setSaving(null);
    if (dbError) {
      console.error('Failed to update status', dbError);
      setError('Status opslaan mislukt.');
      return;
    }
    onChanged(to);
    invalidateNavCounts();
    const logged = await logActivity(
      request.id, 'system',
      `Status gewijzigd: ${STATUS_LABELS[current]} → ${STATUS_LABELS[normalizeStatus(to)]}`,
    );
    if (logged) onLogged?.();
  }

  return (
    <section aria-label="Status" className="mb-6 rounded-xl border border-line bg-surface-elevated shadow-panel">
      {dead ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-4">
          <span className="rounded-full border border-danger/30 bg-danger/10 px-3 py-1 text-sm font-medium text-danger">
            {STATUS_LABELS[current]}
          </span>
          <p className="mr-auto text-sm text-muted">Deze aanvraag gaat niet door. Je kunt hem heropenen.</p>
          {targets.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => change(s)}
              disabled={saving !== null}
              className="h-10 rounded-lg border border-line-strong px-3.5 text-sm text-white/85 transition-colors duration-200 hover:border-white/30 hover:text-white disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-light focus-visible:outline-offset-2"
            >
              Terug naar {STATUS_LABELS[s].toLowerCase()}
            </button>
          ))}
        </div>
      ) : (
        <>
          {/* The track scrolls sideways on a phone. The edge fade is the only
              hint that the row runs on; a scrollbar here would be one custom
              control too many. */}
          <ol
            ref={trackRef}
            className="flex gap-1 overflow-x-auto px-3 pb-3 pt-4 [mask-image:linear-gradient(to_right,transparent,#000_1.5rem,#000_calc(100%-1.5rem),transparent)] [scrollbar-width:none] sm:[mask-image:none] [&::-webkit-scrollbar]:hidden"
          >
            {STATUS_CHAIN.map((step, index) => {
              const isCurrent = step === current;
              const done = index < currentIndex;
              const reachable = targets.includes(step);
              const busy = saving === step;
              return (
                <li key={step} ref={isCurrent ? currentRef : undefined} className="min-w-[5.5rem] flex-1">
                  <button
                    type="button"
                    aria-current={isCurrent ? 'step' : undefined}
                    disabled={isCurrent || !reachable || saving !== null}
                    title={isCurrent ? 'Huidige status' : reachable ? `Zet op ${STATUS_LABELS[step]}` : `${STATUS_LABELS[step]} kan niet vanaf hier`}
                    onClick={() => change(step)}
                    className={`group flex w-full flex-col gap-2 rounded-lg px-2 pb-2 pt-1 text-left transition-colors duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-light focus-visible:-outline-offset-2 ${
                      reachable && saving === null ? 'cursor-pointer hover:bg-white/[0.05]' : 'cursor-default'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`h-[0.1875rem] w-full rounded-full transition-colors duration-200 ${
                        isCurrent ? 'bg-gold' : done ? 'bg-gold/40' : reachable ? 'bg-white/25 group-hover:bg-gold/60' : 'bg-white/10'
                      }`}
                    />
                    <span className={`text-[0.8125rem] leading-tight ${
                      isCurrent ? 'font-semibold text-gold-light' : done ? 'text-white/70' : reachable ? 'text-white/85' : 'text-muted'
                    }`}>
                      {busy ? 'Bezig…' : STATUS_LABELS_SHORT[step]}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-3 border-t border-line px-5 py-3">
            <p className="mr-auto text-sm text-muted">
              Staat op <span className="font-medium text-white">{STATUS_LABELS[current]}</span>
            </p>
            {next && (
              <button
                type="button"
                onClick={() => change(next)}
                disabled={saving !== null}
                className="h-10 rounded-lg bg-gold px-4 text-sm font-medium text-surface transition-colors duration-200 hover:bg-gold-light disabled:bg-line-strong disabled:text-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-light focus-visible:outline-offset-2"
              >
                {saving === next ? 'Bezig…' : `Zet op ${STATUS_LABELS[next].toLowerCase()}`}
              </button>
            )}
            {targets.filter((s) => isDead(s)).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => change(s)}
                disabled={saving !== null}
                className="h-10 rounded-lg border border-line-strong px-3.5 text-sm text-muted transition-colors duration-200 hover:border-danger/40 hover:text-danger disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-danger focus-visible:outline-offset-2"
              >
                {s === 'declined' ? 'Afwijzen' : 'Annuleren'}
              </button>
            ))}
          </div>
        </>
      )}

      {error && <p role="alert" className="border-t border-danger/30 bg-danger/10 px-5 py-2.5 text-sm text-danger">{error}</p>}
    </section>
  );
}
