// The quote: lines you can change while it is a draft, then the answer of the
// customer. Totals follow the lines; every calculation lives in shared/lib.

import { useEffect, useMemo, useRef, useState, type FocusEvent, type MouseEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../../../shared/lib/supabase';
import { logActivity } from '../../lib/activity';
import {
  addLine as storeLine, logSent, moveQuote, NotADraft, readSentAmount, removeLine as deleteLine, sendQuote,
  storeQuoteTotal, updateLine,
} from '../../lib/draftQuote';
import { catchFocus } from '../../lib/focus';
import { formatNumber } from '../../lib/numbers';
import { usePageSaveState, useRowSaver, withEdits } from '../../lib/saveState';
import { REFUSED } from '../../lib/rowQueue';
import { attemptFor, newestQuote, storeQuote, type QuoteWithLines } from '../../lib/storeQuote';
import { unwrap, useLoad } from '../../lib/useLoad';
import { useMedia } from '../../lib/useMedia';
import { useNumberDrafts } from '../../lib/useNumberDrafts';
import { useUnsavedForm } from '../../lib/useUnsavedForm';
import { IconAlert, IconNote, IconPlus, IconPrinter, IconTrash } from '../../components/icons';
import { Button } from '../../ui/Button';
import { ConfirmDialog } from '../../ui/ConfirmDialog';
import { EmptyState } from '../../ui/EmptyState';
import { ErrorState } from '../../ui/ErrorState';
import { Facts } from '../../ui/Facts';
import { IconButton } from '../../ui/IconButton';
import { NumberField } from '../../ui/NumberField';
import { SkeletonList } from '../../ui/Skeleton';
import { StickyBar } from '../../ui/StickyBar';
import { TextField } from '../../ui/TextField';
import { useToast } from '../../ui/Toast';
import { formatDateNL, formatEuro, toDateOnly } from '../../../shared/lib/format';
import { documentTotals, lineTotalIncl, type DocumentTotals } from '../../../shared/lib/money';
import { prefillQuoteLines } from '../../../shared/lib/documents';
import { isTransitionAllowed, normalizeStatus, quoteAdvances, type CanonicalStatus } from '../../../shared/lib/workflow';
import type { Quote, QuoteLine, QuoteRequest } from '../../../shared/types/db';

interface Props {
  request: QuoteRequest;
  packageName: string;
  onLogged: () => void;
  /** Sets the status of the request; reports its own failure. */
  writeStatus: (from: CanonicalStatus, to: CanonicalStatus) => Promise<boolean>;
}

const DOC_STATUS: Record<Quote['status'], { label: string; className: string }> = {
  draft: { label: 'Concept', className: 'text-prose' },
  sent: { label: 'Verstuurd', className: 'text-ink' },
  accepted: { label: 'Geaccepteerd', className: 'text-ok' },
  declined: { label: 'Afgewezen', className: 'text-danger' },
  expired: { label: 'Verlopen', className: 'text-danger' },
};

const bySort = (a: QuoteLine, b: QuoteLine) => a.sort_order - b.sort_order;

/** A line, or under the id of the quote only its total. */
type LineEdit = QuoteLine & { totalOnly: true };

interface Loaded extends QuoteWithLines {
  /** What it was sent for, once it has been. */
  sentFor?: number | null;
}

/** The quote tabs on screen, per request. An undo can come from a tab that was
 *  closed and opened again since. */
const onScreen = new Map<string, () => Promise<void>>();

export function QuoteTab({ request, packageName, onLogged, writeStatus }: Props) {
  const toast = useToast();
  const page = usePageSaveState();
  const drafts = useNumberDrafts();
  const [busy, setBusy] = useState<string | null>(null);
  const [declining, setDeclining] = useState(false);
  const [freshId, setFreshId] = useState<string | null>(null);

  const key = `offerteregels-${request.id}`;
  const { data, error, loading, reload, setData } = useLoad<Loaded>(async () => {
    const { quote, lines } = await newestQuote(request.id);
    if (quote?.status !== 'draft') return { quote, lines, sentFor: quote && await readSentAmount(quote) };
    // Left behind by a line that changed where the total could not follow.
    if (documentTotals(lines).totalIncl !== quote.total_incl) {
      storeQuoteTotal(quote.id).catch((cause) => { console.error('Failed to repair a quote total', cause); });
    }
    return { quote, lines: withEdits(key, lines) };
  }, [request.id]);
  useEffect(() => {
    onScreen.set(request.id, reload);
    return () => { if (onScreen.get(request.id) === reload) onScreen.delete(request.id); };
  }, [request.id, reload]);

  const quote = data?.quote ?? null;
  const lines = useMemo(() => data?.lines ?? [], [data]);
  const totals = useMemo(() => documentTotals(lines), [lines]);
  const editable = quote?.status === 'draft';
  /** From the tap on "verstuurd" until it is settled. */
  const locked = busy === 'sent';
  const invalid = editable && drafts.any;
  useUnsavedForm(invalid);

  // Every step in the life of a quote takes its own button away.
  const heading = useRef<HTMLHeadingElement>(null);
  const step = quote && `${quote.id} ${quote.status}`;
  const seen = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (!data || busy || declining) return;
    const moved = seen.current !== undefined && seen.current !== step;
    seen.current = step;
    if (moved) catchFocus(() => heading.current);
  }, [data, step, busy, declining]);

  const setLines = (change: (lines: QuoteLine[]) => QuoteLine[]) => setData((d) => ({ ...d, lines: change(d.lines) }));
  const setQuote = (patch: Partial<Quote>) => setData((d) => ({ ...d, quote: d.quote && { ...d.quote, ...patch } }));

  /** The last save was refused, and that has been said. */
  const wasRefused = useRef(false);
  /** The quote was sent meanwhile, here or in another tab. Works without this
   *  screen too: a message, and what is stored on the screen that is there. */
  function refused(cause: NotADraft, lost = 'Je wijziging is niet opgeslagen.') {
    wasRefused.current = true;
    const name = quote ? `Offerte ${quote.quote_number}` : 'Deze offerte';
    toast.error(cause.left
      ? `${name} is al verstuurd, maar je laatste wijziging is er nog in terechtgekomen. Kijk de regels na.`
      : `${name} is al verstuurd. ${lost} Maak een nieuwe versie om hem aan te passen.`);
    void onScreen.get(request.id)?.();
  }

  // A line is saved once the total on the quote has followed it.
  const saver = useRowSaver<LineEdit>({
    key,
    what: `offerte van ${request.full_name}`,
    save: async (id, { totalOnly, quote_id, ...edit }) => {
      try {
        if (totalOnly) await storeQuoteTotal(id);
        else await updateLine(quote_id!, id, edit);
        return null;
      } catch (cause) {
        if (cause instanceof NotADraft) { refused(cause); return REFUSED; }
        console.error('Failed to save quote line', cause);
        return totalOnly ? 'Offertetotaal opslaan lukt niet.' : 'Offerteregel opslaan lukt niet.';
      }
    },
  });

  /** One action at a time; says what failed and then shows what is stored. */
  async function run(name: string, failed: string, action: () => Promise<void>, lost?: string) {
    if (busy) return;
    setBusy(name);
    try {
      await action();
    } catch (cause) {
      if (cause instanceof NotADraft) refused(cause, lost);
      else {
        console.error(failed, cause);
        toast.error(`${failed} Probeer het opnieuw.`);
        void reload();
      }
    }
    setBusy(null);
  }

  /** False when the quote had already moved on in another tab. */
  async function answered(id: string, patch: Partial<Quote>): Promise<boolean> {
    const stored = await moveQuote(id, 'sent', patch);
    if (stored) { setQuote(stored); return true; }
    toast.error('Deze offerte is intussen in een ander venster gewijzigd. Dit staat er nu.');
    await reload();
    return false;
  }

  /** Made from another tab, or by a try whose answer got lost. */
  async function showStored(version: number): Promise<boolean> {
    const stored = await newestQuote(request.id);
    if (!stored.quote || stored.quote.version < version) return false;
    setData(stored);
    toast.success(`Offerte ${stored.quote.quote_number} was al gemaakt en staat hier nu`);
    return true;
  }

  async function log(text: string) {
    if (await logActivity(request.id, 'system', text)) onLogged();
  }

  /** What you see has to be what is stored before the quote leaves. */
  async function storeFirst(): Promise<boolean> {
    if (invalid) { toast.error('Vul eerst in elke regel een geldig getal in.'); return false; }
    wasRefused.current = false;
    if (await page.saveNow()) return true;
    if (!wasRefused.current) toast.error('Niet alle wijzigingen zijn opgeslagen. Probeer dat eerst opnieuw.');
    return false;
  }

  const createQuote = () => run('create', 'Offerte maken lukt niet.', async () => {
    if (await showStored(1)) return;
    const [pkgRes, setRes] = await Promise.all([
      supabase.from('service_packages').select('package_name, price, price_unit').eq('id', request.package_id).single(),
      supabase.from('service_settings').select('*').limit(1).single(),
    ]);
    const pkg = unwrap(pkgRes)!;
    const settings = unwrap(setRes)!;
    // Last of the reads: a number that is handed out is used up.
    const attempt = attemptFor(request.id, 1);
    const number = attempt.number ??= unwrap(await supabase.rpc('next_document_number', { p_kind: 'quote', p_year: new Date().getFullYear() })) as string;

    const prefill = prefillQuoteLines(request, pkg, settings);
    const validUntil = new Date();
    validUntil.setDate(validUntil.getDate() + (settings.quote_valid_days ?? 14));
    setData(await storeQuote(attempt, {
      request_id: request.id, quote_number: number, version: 1, valid_until: toDateOnly(validUntil),
      total_incl: documentTotals(prefill).totalIncl,
    }, prefill));
    toast.success(`Offerte ${number} gemaakt`);
    await log(`Offerte ${number} aangemaakt`);
  });

  const newVersion = () => run('version', 'Nieuwe versie maken lukt niet.', async () => {
    if (!quote) return;
    const version = quote.version + 1;
    if (await showStored(version)) return;
    setData(await storeQuote(attemptFor(request.id, version), {
      request_id: request.id,
      quote_number: quote.quote_number,
      version,
      valid_until: quote.valid_until,
      total_incl: totals.totalIncl,
    }, lines.map(({ id: _id, quote_id: _quote, ...line }) => line)));
    toast.success(`Versie ${version} staat klaar als concept`);
    await log(`Nieuwe versie van offerte ${quote.quote_number} (v${version})`);
  });

  const markSent = () => run('sent', 'Markeren als verstuurd lukt niet.', async () => {
    if (!quote || !await storeFirst()) return;
    const sent = await sendQuote(quote, lines);
    if (!sent) {
      toast.error('De regels zijn intussen gewijzigd. Kijk ze na en probeer het opnieuw.');
      await reload();
      return;
    }
    setQuote(sent);
    if (await logSent(quote, totals.totalIncl)) onLogged();
    const from = normalizeStatus(request.status);
    if (quoteAdvances(from, 'quoted') && !await writeStatus(from, 'quoted')) return;
    // An undo that came too late has just said the same, and more.
    if (!wasRefused.current) toast.success(`Offerte ${quote.quote_number} staat op verstuurd`);
  }, 'Dit staat er nu.');

  const accept = () => run('accept', 'Akkoord vastleggen lukt niet.', async () => {
    if (!quote) return;
    if (!await answered(quote.id, { status: 'accepted', accepted_at: new Date().toISOString() })) return;
    await log(`Klant akkoord met offerte ${quote.quote_number}`);
    const from = normalizeStatus(request.status);
    if (quoteAdvances(from, 'booked') && !await writeStatus(from, 'booked')) return;
    toast.success('Klant akkoord, de klus is geboekt');
  });

  const from = normalizeStatus(request.status);
  const declineEndsRequest = isTransitionAllowed(from, 'declined');
  const decline = () => run('decline', 'Afwijzing vastleggen lukt niet.', async () => {
    if (!quote) return;
    if (!await answered(quote.id, { status: 'declined' })) return;
    await log(`Klant heeft offerte ${quote.quote_number} afgewezen`);
    if (declineEndsRequest && !await writeStatus(from, 'declined')) return;
    toast.success(`Offerte ${quote.quote_number} is afgewezen`);
  }).finally(() => setDeclining(false));

  function patchLine({ id, quote_id }: QuoteLine, patch: Partial<QuoteLine>) {
    setLines((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)));
    saver.touch(id, { ...patch, quote_id });
  }

  /** For a line that is stored while its total is not. */
  const followUp = (quoteId: string, { totalStored }: { totalStored: boolean }) => {
    if (!totalStored) saver.touch(quoteId, { totalOnly: true });
  };

  const addLine = () => run('line', 'Regel toevoegen lukt niet.', async () => {
    if (!quote) return;
    const line: QuoteLine = {
      id: crypto.randomUUID(), quote_id: quote.id, description: '', quantity: 1, unit: 'st', unit_price_incl: 0,
      vat_rate: lines[0]?.vat_rate ?? 21, sort_order: Math.max(-1, ...lines.map((l) => l.sort_order)) + 1,
    };
    followUp(quote.id, await storeLine(line));
    setLines((prev) => [...prev, line]);
    setFreshId(line.id);
  }, 'Er is geen regel toegevoegd.');

  async function removeLine(line: QuoteLine) {
    const name = line.description || 'Regel zonder omschrijving';
    const edits = saver.edits(line.id);
    saver.forget(line.id);
    setLines((prev) => prev.filter((l) => l.id !== line.id));
    try {
      followUp(line.quote_id, await deleteLine(line));
    } catch (cause) {
      if (cause instanceof NotADraft) { refused(cause, 'De regel is niet verwijderd.'); return; }
      console.error('Failed to delete quote line', cause);
      setLines((prev) => [...prev, line].sort(bySort));
      // An edit that was waiting has to be written after all.
      saver.touch(line.id, edits);
      toast.error(`${name} verwijderen lukt niet. De regel staat er weer.`);
      return;
    }
    drafts.drop(line.id);
    toast.undo(`${name} verwijderd`, async () => {
      try {
        // Pressed while the quote is on its way out: this waits for the outcome.
        followUp(line.quote_id, await storeLine(line));
      } catch (cause) {
        if (cause instanceof NotADraft) { refused(cause, 'De regel is niet teruggezet.'); return; }
        console.error('Failed to restore quote line', cause);
        toast.error(`${name} terugzetten lukt niet. Voeg de regel opnieuw toe.`);
        return;
      }
      setLines((prev) => [...prev, line].sort(bySort));
      const shown = onScreen.get(request.id);
      if (shown !== reload) await shown?.();
    });
  }

  if (!data) {
    return error
      ? <ErrorState title="Offerte laden lukt niet" onRetry={() => void reload()} busy={loading} />
      : <SkeletonList rows={3} />;
  }

  if (!quote) {
    return (
      <EmptyState
        title="Nog geen offerte"
        icon={IconNote}
        action={<Button variant="primary" busy={busy === 'create'} onClick={() => void createQuote()}>Offerte maken</Button>}
      >
        De eerste regels komen uit {packageName ? `pakket ${packageName}` : 'het pakket'}, de aantallen en de
        reisafstand. Daarna pas je alles aan.
      </EmptyState>
    );
  }

  const status = DOC_STATUS[quote.status];
  const overdue = quote.status === 'sent' && quote.valid_until < toDateOnly(new Date());

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_16rem] xl:gap-x-8">
      <div className="flex flex-col gap-4 xl:col-span-2 xl:flex-row xl:items-center xl:justify-between">
        <div>
          <h2 ref={heading} tabIndex={-1} className="flex flex-wrap items-center gap-x-3 gap-y-1 text-title outline-none">
            Offerte {quote.quote_number}
            <span className={`rounded-full border border-line bg-surface px-2.5 py-1 text-caption font-medium ${status.className}`}>{status.label}</span>
          </h2>
          <p className="mt-1 text-small text-prose">
            <Facts items={[
              quote.version > 1 && `Versie ${quote.version}`,
              <span className={overdue ? 'text-danger' : ''}>{overdue ? 'was geldig tot' : 'geldig tot'} {formatDateNL(quote.valid_until)}</span>,
            ]} />
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          {quote.status === 'draft' && (
            <Button variant="primary" className="max-sm:w-full" busy={busy === 'sent'} disabled={lines.length === 0} onClick={() => void markSent()}>
              Markeren als verstuurd
            </Button>
          )}
          {quote.status === 'sent' && (
            <div className="flex w-full gap-3 sm:contents">
              <Button variant="primary" className="max-sm:flex-1 max-sm:px-3" busy={busy === 'accept'} onClick={() => void accept()}>Klant akkoord</Button>
              <Button className="max-sm:flex-1 max-sm:px-3" onClick={() => setDeclining(true)}>Klant wijst af</Button>
            </div>
          )}
          <PreviewButton quoteId={quote.id} unsaved={page.unsaved || invalid} storeFirst={storeFirst} />
          {quote.status !== 'draft' && quote.status !== 'expired' && (
            <Button busy={busy === 'version'} onClick={() => void newVersion()}>Nieuwe versie</Button>
          )}
        </div>
      </div>

      {!editable && <SentNotice sentFor={data.sentFor} now={totals.totalIncl} />}

      {editable && (
        <StickyBar className="xl:hidden">
          <p className="flex items-baseline justify-between gap-4 text-body text-prose">
            Totaal incl. btw <span className="text-title text-ink">{formatEuro(totals.totalIncl)}</span>
          </p>
        </StickyBar>
      )}

      <div className="min-w-0">
        {editable ? (
          <LineEditor
            lines={lines}
            drafts={drafts}
            freshId={freshId}
            adding={busy === 'line'}
            locked={locked}
            onPatch={patchLine}
            onRemove={(line) => void removeLine(line)}
            onAdd={() => void addLine()}
          />
        ) : <LineList lines={lines} />}
      </div>

      <Totals totals={totals} />

      <ConfirmDialog
        open={declining}
        title={`Offerte ${quote.quote_number} afgewezen?`}
        confirmLabel="Klant wijst af"
        cancelLabel="Niet doen"
        busy={busy === 'decline'}
        onConfirm={() => void decline()}
        onCancel={() => setDeclining(false)}
      >
        {declineEndsRequest
          ? <>De aanvraag van {request.full_name} gaat naar het archief. Je kunt hem daar heropenen.</>
          : <>Alleen de offerte wordt afgewezen. De klus zelf blijft staan; gaat die niet door, wijzig dan de status bovenaan.</>}
      </ConfirmDialog>
    </div>
  );
}

/** The app never changes a quote that has left. It did once, and a change from
 *  another device can still cross the sending. */
function SentNotice({ sentFor, now }: { sentFor?: number | null; now: number }) {
  if (sentFor === undefined || sentFor === null || sentFor === now) return null;
  return (
    <p role="note" className="flex items-start gap-2 rounded-card border border-danger px-4 py-3 text-body text-ink xl:col-span-2">
      <IconAlert size={18} className="mt-0.5 shrink-0 text-danger" />
      <span className="min-w-0">
        Deze offerte is verstuurd met {formatEuro(sentFor)}, maar de regels tellen nu op tot {formatEuro(now)}.
        {' '}Kijk na welk bedrag de klant heeft gekregen. Klopt dit niet, maak dan een nieuwe versie.
      </span>
    </p>
  );
}

/** The print view: a new tab in a browser, the same window in the installed
 *  app, where a new tab would open the browser. */
function PreviewButton({ quoteId, unsaved, storeFirst }: { quoteId: string; unsaved: boolean; storeFirst: () => Promise<boolean> }) {
  const asApp = useMedia('(display-mode: standalone)');
  const navigate = useNavigate();
  const path = `/print/offerte/${quoteId}`;

  async function onClick(e: MouseEvent) {
    if (!unsaved) return;
    e.preventDefault();
    // Opened before the wait, or the browser blocks it as a pop-up.
    const tab = asApp ? null : window.open('', '_blank');
    if (!await storeFirst()) { tab?.close(); return; }
    if (tab) tab.location.href = `/admin${path}`;
    else void navigate(path);
  }

  return asApp
    ? <Button icon={IconPrinter} to={path} onClick={(e) => void onClick(e)}>Voorbeeld</Button>
    : <Button icon={IconPrinter} href={`/admin${path}`} target="_blank" rel="noopener" onClick={(e) => void onClick(e)}>Voorbeeld</Button>;
}

const amountLine = (line: QuoteLine) => `${formatNumber(line.quantity)} ${line.unit} × ${formatEuro(line.unit_price_incl)}`;

/** A quote that has left is something to read. */
function LineList({ lines }: { lines: QuoteLine[] }) {
  if (lines.length === 0) return <EmptyState title="Deze offerte heeft geen regels">Maak een nieuwe versie om regels toe te voegen.</EmptyState>;
  return (
    <ul aria-label="Offerteregels" className="rounded-card border border-line bg-surface-elevated">
      {lines.map((line) => (
        <li key={line.id} className="flex items-baseline justify-between gap-4 border-b border-line px-4 py-3 last:border-b-0">
          <span className="min-w-0 break-words text-body text-ink">
            {line.description || 'Zonder omschrijving'}
            <span className="block text-small text-muted">{amountLine(line)}</span>
          </span>
          <span className="shrink-0 text-body font-medium text-ink">{formatEuro(lineTotalIncl(line))}</span>
        </li>
      ))}
    </ul>
  );
}

const PRICE = { decimals: 2, min: -999_999, max: 999_999, money: true, autosaved: true } as const;
const QUANTITY = { decimals: 2, autosaved: true } as const;
const COLUMNS = 'grid-cols-[minmax(0,1fr)_5rem_6rem_6.5rem_6.5rem_2.75rem]';

function LineEditor({ lines, drafts, freshId, adding, locked, onPatch, onRemove, onAdd }: {
  lines: QuoteLine[];
  drafts: ReturnType<typeof useNumberDrafts>;
  freshId: string | null;
  adding: boolean;
  /** Read-only for a moment, and not disabled: that would drop the focus. */
  locked: boolean;
  onPatch: (line: QuoteLine, patch: Partial<QuoteLine>) => void;
  onRemove: (line: QuoteLine) => void;
  onAdd: () => void;
}) {
  const wide = useMedia('(min-width: 1024px)');
  const list = useRef<HTMLUListElement>(null);
  const add = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (freshId) list.current?.querySelector<HTMLElement>(`[data-line="${freshId}"] input`)?.focus();
  }, [freshId]);

  /** The button goes with its row; go on to the row that took its place. */
  function remove(line: QuoteLine, index: number) {
    onRemove(line);
    requestAnimationFrame(() => {
      const rows = list.current?.querySelectorAll('[data-line]') ?? [];
      (rows[Math.min(index, rows.length - 1)] ?? add.current)?.querySelector('button')?.focus({ preventScroll: true });
    });
  }

  /** Typing replaces a number; nobody wants to delete the old one first. */
  function selectNumber(e: FocusEvent) {
    if (e.target instanceof HTMLInputElement && e.target.inputMode) e.target.select();
  }

  return (
    <div className="rounded-card border border-line bg-surface-elevated">
      {wide && lines.length > 0 && (
        <div aria-hidden="true" className={`grid ${COLUMNS} gap-x-2 border-b border-line px-4 py-3 text-small font-medium text-prose`}>
          <span>Omschrijving</span>
          <span className="text-right">Aantal</span>
          <span>Eenheid</span>
          <span className="text-right">Prijs incl. btw</span>
          <span className="text-right">Totaal</span>
        </div>
      )}
      <ul ref={list} aria-label="Offerteregels" onFocus={selectNumber}>
        {lines.map((line, i) => {
          const quantity = drafts.show(`${line.id}:quantity`, line.quantity);
          const price = drafts.show(`${line.id}:price`, line.unit_price_incl);
          const right = '[&_input]:text-right';
          const total = <span className="text-body font-medium text-ink [overflow-wrap:anywhere]">{formatEuro(lineTotalIncl(line))}</span>;
          const description = (
            <TextField
              label="Omschrijving" hideLabel={wide} className="min-w-0 flex-1"
              readOnly={locked}
              value={line.description}
              onChange={(next) => onPatch(line, { description: next })}
            />
          );
          const bin = (
            <IconButton
              tone="danger" icon={IconTrash} disabled={locked}
              label={`${line.description || 'Regel zonder omschrijving'} verwijderen`}
              onClick={() => remove(line, i)}
            />
          );
          return (
            <li
              key={line.id}
              data-line={line.id}
              aria-label={`Regel ${i + 1}`}
              className={`grid gap-3 border-b border-line px-4 py-4 ${wide ? `${COLUMNS} lg:gap-2 lg:py-2` : 'grid-cols-2 sm:grid-cols-4'}`}
            >
              {wide ? description : <span className="col-span-full -mr-2 flex items-end gap-1">{description}{bin}</span>}
              <NumberField
                {...QUANTITY} readOnly={locked} label="Aantal" hideLabel={wide} className={right}
                value={quantity}
                onChange={(n) => drafts.take(`${line.id}:quantity`, n, (value) => onPatch(line, { quantity: value }))}
              />
              <TextField
                label="Eenheid" hideLabel={wide}
                readOnly={locked}
                value={line.unit}
                onChange={(unit) => onPatch(line, { unit })}
              />
              <NumberField
                {...PRICE} readOnly={locked} label="Prijs incl. btw" hideLabel={wide} className={right}
                value={price}
                onChange={(n) => drafts.take(`${line.id}:price`, n, (value) => onPatch(line, { unit_price_incl: value }))}
              />
              {wide
                ? <span className="flex min-h-11 items-center justify-end self-start text-right">{total}</span>
                : (
                  <span className="flex min-w-0 flex-col items-end gap-1.5 text-right text-small font-medium text-prose">
                    Totaal <span className="flex min-h-11 items-center">{total}</span>
                  </span>
                )}
              {wide && bin}
            </li>
          );
        })}
      </ul>
      <div ref={add} className="p-2">
        <Button variant="quiet" icon={IconPlus} busy={adding} disabled={locked} onClick={onAdd}>Regel toevoegen</Button>
      </div>
    </div>
  );
}

function Totals({ totals }: { totals: DocumentTotals }) {
  return (
    <section aria-label="Totalen" className="w-full sm:ml-auto sm:max-w-xs xl:sticky xl:top-6 xl:max-w-none xl:self-start">
      <dl className="flex flex-col gap-2 whitespace-nowrap text-body">
        <div className="flex justify-between gap-4 text-prose"><dt>Subtotaal excl. btw</dt><dd>{formatEuro(totals.totalEx)}</dd></div>
        {totals.groups.map((g) => (
          <div key={g.rate} className="flex justify-between gap-4 text-prose"><dt>Btw {formatNumber(g.rate)}%</dt><dd>{formatEuro(g.vat)}</dd></div>
        ))}
        <div className="mt-1 flex justify-between gap-4 border-t border-line pt-3 text-title text-ink"><dt>Totaal incl. btw</dt><dd>{formatEuro(totals.totalIncl)}</dd></div>
      </dl>
    </section>
  );
}
