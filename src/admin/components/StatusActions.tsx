// Moving a request through its chain: one button for the logical next step, a
// menu for every other step that is allowed. Forward can be undone from the
// toast; back and off ask first.

import { useRef, useState } from 'react';
import { Button } from '../ui/Button';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { Menu } from '../ui/Menu';
import {
  allowedTransitions, isDead, normalizeStatus, STATUS_CHAIN, STATUS_LABELS, type CanonicalStatus,
} from '../../shared/lib/workflow';
import type { QuoteRequest } from '../../shared/types/db';

interface Props {
  request: QuoteRequest;
  /** Gold only where this is the main action on the screen. */
  primary: boolean;
  onChange: (to: CanonicalStatus) => Promise<void>;
}

const lower = (status: CanonicalStatus) => STATUS_LABELS[status].toLowerCase();

function stepLabel(from: CanonicalStatus, to: CanonicalStatus): string {
  if (to === 'declined') return 'Aanvraag afwijzen';
  if (to === 'cancelled') return 'Klus annuleren';
  if (isDead(from)) return `Heropenen als ${lower(to)}`;
  if (STATUS_CHAIN.indexOf(to) < STATUS_CHAIN.indexOf(from)) return `Terug naar ${lower(to)}`;
  return to === 'quoted' ? 'Offerte is verstuurd' : `Zet op ${lower(to)}`;
}

/** The day is taken on the website from this status on. */
const holdsDate = (status: CanonicalStatus) =>
  STATUS_CHAIN.indexOf(status) >= STATUS_CHAIN.indexOf('booked');

export function StatusActions({ request, primary, onChange }: Props) {
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState<CanonicalStatus | null>(null);
  const menu = useRef<HTMLSpanElement>(null);

  const current = normalizeStatus(request.status);
  const targets = allowedTransitions(request.status);
  // Somebody looked at a request that was called off, so it reopens as that.
  const next = isDead(current) ? 'reviewed' : STATUS_CHAIN[STATUS_CHAIN.indexOf(current) + 1];
  const others = targets.filter((to) => to !== next);

  const needsQuestion = (to: CanonicalStatus) =>
    isDead(to) || (!isDead(current) && STATUS_CHAIN.indexOf(to) < STATUS_CHAIN.indexOf(current));

  async function change(to: CanonicalStatus) {
    setBusy(true);
    await onChange(to);
    setBusy(false);
    setAsking(null);
    // The last step takes its button with it, and a menu that was busy lost
    // focus: the menu is what is left to go on with.
    requestAnimationFrame(() => {
      if (document.activeElement === document.body) menu.current?.querySelector('button')?.focus({ preventScroll: true });
    });
  }

  return (
    <>
      {next && targets.includes(next) && (
        <Button
          variant={primary ? 'primary' : 'secondary'}
          className="max-md:flex-1"
          busy={busy && !asking}
          onClick={() => void change(next)}
        >
          {isDead(current) ? 'Heropenen' : stepLabel(current, next)}
        </Button>
      )}
      <span ref={menu} className="contents">
        <Menu
          label="Andere status"
          showLabel="wide"
          disabled={busy}
          items={others.map((to) => ({
            label: stepLabel(current, to),
            tone: isDead(to) ? 'danger' : 'neutral',
            onSelect: () => { if (needsQuestion(to)) setAsking(to); else void change(to); },
          }))}
        />
      </span>
      <ConfirmDialog
        open={asking !== null}
        title={asking ? `${stepLabel(current, asking)}?` : ''}
        confirmLabel={asking === 'declined' ? 'Afwijzen' : asking === 'cancelled' ? 'Klus annuleren' : 'Terugzetten'}
        cancelLabel="Niet doen"
        tone={asking && isDead(asking) ? 'danger' : 'neutral'}
        busy={busy}
        onConfirm={() => { if (asking) void change(asking); }}
        onCancel={() => setAsking(null)}
      >
        {asking && isDead(asking) ? (
          <>
            De aanvraag van {request.full_name} gaat naar het archief. Je kunt hem daar heropenen.
            {' '}De klant krijgt hier geen bericht van.
          </>
        ) : <>De aanvraag van {request.full_name} staat nu op {lower(current)}.</>}
        {asking && holdsDate(current) && !holdsDate(asking) && <> De datum komt op de website weer vrij.</>}
      </ConfirmDialog>
    </>
  );
}
