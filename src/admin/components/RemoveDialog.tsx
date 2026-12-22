// Deleting a package or a cocktail for good, or setting it to inactive when
// requests still point at it. See lib/deletion.ts for why those cannot go.

import { useState } from 'react';
import { deleteCocktail, deletePackage, setActive, type Archivable } from '../lib/deletion';
import { ConfirmDialog } from '../ui/ConfirmDialog';

interface Target {
  id: string;
  name: string;
  is_active: boolean;
}

interface Props {
  table: Archivable;
  target: Target | null;
  onCancel: () => void;
  onDone: (outcome: 'deleted' | 'archived') => void;
}

const WORDS = {
  service_packages: {
    one: 'pakket', it: 'Het pakket',
    lost: 'Het pakket verdwijnt van de site, samen met zijn paklijst.',
    archive: 'Zet het op inactief: klanten zien het dan niet meer en de aanvragen blijven kloppen.',
    archived: 'Het staat al op inactief, dus klanten zien het niet.',
  },
  cocktail_menu: {
    one: 'cocktail', it: 'De cocktail',
    lost: 'De cocktail verdwijnt, samen met zijn recept.',
    archive: 'Zet hem op inactief: je kunt hem dan niet meer kiezen en de geplande klussen blijven kloppen.',
    archived: 'Hij staat al op inactief, dus je kunt hem niet meer kiezen.',
  },
} as const;

export function RemoveDialog({ table, target, onCancel, onDone }: Props) {
  const words = WORDS[table];
  const [usedBy, setUsedBy] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function finish(run: () => void) {
    setUsedBy(null);
    setError(null);
    run();
  }

  async function confirm() {
    if (!target) return;
    setBusy(true);
    setError(null);
    if (usedBy !== null) {
      const message = await setActive(table, target.id, false);
      setBusy(false);
      if (message) setError(message);
      else finish(() => onDone('archived'));
      return;
    }
    const outcome = await (table === 'service_packages' ? deletePackage(target.id) : deleteCocktail(target.id));
    setBusy(false);
    if (outcome.kind === 'in-use') setUsedBy(outcome.count);
    else if (outcome.kind === 'failed') setError(outcome.message);
    else finish(() => onDone('deleted'));
  }

  const inUse = usedBy !== null;
  const canArchive = inUse && target?.is_active;

  return (
    <ConfirmDialog
      open={target !== null}
      title={inUse ? `${words.it} is nog in gebruik` : `${target?.name ?? ''} verwijderen?`}
      confirmLabel={!inUse ? 'Verwijderen' : canArchive ? 'Op inactief zetten' : undefined}
      cancelLabel={inUse && !canArchive ? 'Sluiten' : undefined}
      tone={inUse ? 'neutral' : 'danger'}
      busy={busy}
      onConfirm={() => void confirm()}
      onCancel={() => finish(onCancel)}
    >
      {inUse
        ? `${target?.name ?? ''} hoort bij ${usedBy === 1 ? '1 aanvraag' : `${usedBy} aanvragen`} en kan daarom niet weg. ${canArchive ? words.archive : words.archived}`
        : `${words.lost} Dit kun je niet ongedaan maken.`}
      {error && <p role="alert" className="mt-3 text-danger">{error}</p>}
    </ConfirmDialog>
  );
}
