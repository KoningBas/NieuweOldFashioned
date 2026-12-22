// A quote as it goes to the customer: a white A4, whatever the theme of the app.
// The paper layout is the default here; `phone:` rearranges it on a small screen
// only.

import { useEffect, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { supabase } from '../../shared/lib/supabase';
import { formatEuro } from '../../shared/lib/format';
import { documentTotals, lineTotalIncl } from '../../shared/lib/money';
import { IconChevronLeft, IconPrinter } from '../components/icons';
import { Message } from '../layout/Message';
import { formatNumber } from '../lib/numbers';
import { unwrap, useLoad } from '../lib/useLoad';
import { Button } from '../ui/Button';
import { ErrorState } from '../ui/ErrorState';
import { Skeleton } from '../ui/Skeleton';
import type { Quote, QuoteLine, QuoteRequest, ServiceSettings } from '../../shared/types/db';

const NL_LONG = new Intl.DateTimeFormat('nl-NL', { day: 'numeric', month: 'long', year: 'numeric' });
const fmtDate = (d: string) => NL_LONG.format(new Date(`${d}T00:00:00`));

interface Doc {
  quote: Quote;
  lines: QuoteLine[];
  request: QuoteRequest;
  settings: ServiceSettings;
}

/** `found: false` is an answer; a failed load is an error. */
type Loaded = { found: false } | ({ found: true } & Doc);

async function load(id: string): Promise<Loaded> {
  const answer = await supabase.from('quotes').select('*').eq('id', id).maybeSingle();
  // An address with half an id in it: the database refuses it, and it does not exist.
  if (answer.error?.code === '22P02') return { found: false };
  const quote = unwrap(answer);
  if (!quote) return { found: false };

  const [lines, request, settings] = await Promise.all([
    supabase.from('quote_lines').select('*').eq('quote_id', id).order('sort_order'),
    supabase.from('quote_requests').select('*').eq('id', quote.request_id).single(),
    supabase.from('service_settings').select('*').limit(1).single(),
  ]);
  return { found: true, quote, lines: unwrap(lines) ?? [], request: unwrap(request), settings: unwrap(settings) };
}

export function PrintQuote() {
  const { id = '' } = useParams<{ id: string }>();
  const { data, error, loading, reload } = useLoad(() => load(id), [id]);
  const doc = data?.found ? data : null;

  // Paper needs the light colours; restore the choice afterwards.
  useEffect(() => {
    const previous = document.documentElement.dataset.theme;
    document.documentElement.dataset.theme = 'light';
    return () => { document.documentElement.dataset.theme = previous; };
  }, []);

  // Also the suggested name of the PDF.
  const title = doc ? `Offerte ${doc.quote.quote_number}` : 'Offerte';
  useEffect(() => { document.title = `${title} · The Old Fashioned`; }, [title]);

  if (data && !data.found) {
    return (
      <Message fullPage title="Offerte niet gevonden" action={<BackButton to="/aanvragen" />}>
        Deze offerte bestaat niet meer. Open de aanvraag om te zien welke offertes er zijn.
      </Message>
    );
  }

  return (
    <div className="min-h-dvh bg-surface pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] pt-[env(safe-area-inset-top)] text-ink print:bg-paper print:p-0">
      <div className="mx-auto flex max-w-[50rem] flex-wrap items-center justify-between gap-3 px-4 py-4 print:hidden">
        <BackButton to={doc ? `/aanvragen/${doc.request.id}?tab=offerte` : '/aanvragen'} />
        <Button variant="primary" icon={IconPrinter} disabled={!doc} onClick={() => window.print()}>Afdrukken / PDF</Button>
      </div>
      {error && !doc ? (
        <div className="mx-auto max-w-[50rem] px-4">
          <ErrorState title="De offerte laden lukt niet" onRetry={() => void reload()} busy={loading} />
        </div>
      ) : (
        <main className="mx-auto max-w-[50rem] bg-paper px-8 py-10 shadow-panel sm:mb-10 print:m-0 print:max-w-[46rem] print:p-0 print:shadow-none print:mx-auto phone:px-4 phone:py-6">
          {doc ? <Sheet doc={doc} /> : <SheetSkeleton />}
        </main>
      )}
    </div>
  );
}

/** Goes back to where you were; in a tab of its own there is nothing to go back
 *  to, so there it opens the request. */
function BackButton({ to }: { to: string }) {
  const navigate = useNavigate();
  return (
    <Button
      variant="quiet"
      icon={IconChevronLeft}
      className="-ml-3"
      to={to}
      onClick={(e) => {
        // The router counts the screens it has shown in this tab.
        if (e.metaKey || e.ctrlKey || e.shiftKey || !(window.history.state?.idx > 0)) return;
        e.preventDefault();
        void navigate(-1);
      }}
    >
      Terug
    </Button>
  );
}

function Sheet({ doc: { quote, lines, request, settings } }: { doc: Doc }) {
  const totals = documentTotals(lines);
  const contact = [
    settings.business_address, settings.business_email, settings.business_phone,
    settings.kvk_number && `KVK ${settings.kvk_number}`,
    settings.vat_number && `Btw ${settings.vat_number}`,
    settings.iban,
  ].filter(Boolean);

  return (
    <>
      <header className="flex items-start justify-between gap-8 border-b-2 border-gold pb-6 phone:flex-col phone:gap-4">
        <div className="min-w-0 break-words">
          <div className="font-heading text-3xl leading-tight">{settings.business_name || 'The Old Fashioned'}</div>
          <div className="mt-1 text-sm text-muted">Cocktails op locatie</div>
        </div>
        <div className="min-w-0 break-words text-right text-xs leading-relaxed text-muted phone:text-left phone:text-small">
          {contact.map((line) => <div key={line}>{line}</div>)}
        </div>
      </header>

      <section className="mt-8 flex flex-wrap items-start justify-between gap-8 phone:flex-col-reverse phone:gap-6">
        <div className="min-w-0 max-w-full">
          <div className="text-xs uppercase tracking-wider text-muted">Aan</div>
          <div className="mt-1 break-words text-document leading-relaxed">
            <div className="font-medium">{request.full_name}</div>
            {request.event_address && <div>{request.event_address}</div>}
            <div>{request.event_postcode} {request.event_city}</div>
            <div className="text-muted">{request.email}</div>
          </div>
        </div>
        <div className="min-w-0 max-w-full text-right phone:text-left">
          <h1 className="font-heading text-2xl">Offerte {quote.quote_number}</h1>
          <dl className="mt-2 break-words text-sm leading-relaxed text-muted">
            <Fact label="Datum">{fmtDate(quote.created_at.slice(0, 10))}</Fact>
            <Fact label="Geldig tot">{fmtDate(quote.valid_until)}</Fact>
            <Fact label="Evenement">{request.event_type}, {fmtDate(request.event_date)}</Fact>
          </dl>
        </div>
      </section>

      <table className="mt-8 w-full border-collapse text-left text-document">
        <thead>
          <tr className="border-b border-ink/25 text-xs uppercase tracking-wider text-muted">
            <th className="py-2 pr-3 font-medium">Omschrijving</th>
            <th className="w-20 py-2 pr-3 text-right font-medium phone:hidden">Aantal</th>
            <th className="w-24 py-2 pr-3 font-medium phone:hidden">Eenheid</th>
            <th className="w-28 py-2 pr-3 text-right font-medium phone:hidden">Prijs</th>
            <th className="w-28 py-2 text-right font-medium phone:w-24">Totaal</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((l) => (
            <tr key={l.id} className="break-inside-avoid border-b border-line-strong align-baseline">
              <td className="break-words py-2.5 pr-3">
                {l.description}
                <span className="hidden text-small text-muted phone:block">
                  {formatNumber(l.quantity)} {l.unit} à {formatEuro(l.unit_price_incl)}
                </span>
              </td>
              <td className="py-2.5 pr-3 text-right phone:hidden">{formatNumber(l.quantity)}</td>
              <td className="py-2.5 pr-3 text-muted phone:hidden">{l.unit}</td>
              <td className="py-2.5 pr-3 text-right phone:hidden">{formatEuro(l.unit_price_incl)}</td>
              <td className="py-2.5 text-right font-medium">{formatEuro(lineTotalIncl(l))}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <dl className="ml-auto mt-6 flex w-64 break-inside-avoid flex-col gap-1.5 text-document phone:w-full">
        <div className="flex justify-between text-muted"><dt>Subtotaal excl. btw</dt><dd>{formatEuro(totals.totalEx)}</dd></div>
        {totals.groups.map((g) => (
          <div key={g.rate} className="flex justify-between text-muted"><dt>Btw {formatNumber(g.rate)}%</dt><dd>{formatEuro(g.vat)}</dd></div>
        ))}
        <div className="mt-1 flex justify-between border-t-2 border-gold pt-2 text-lg font-semibold">
          <dt>Totaal</dt><dd>{formatEuro(totals.totalIncl)}</dd>
        </div>
      </dl>

      <footer className="mt-10 break-inside-avoid border-t border-line-strong pt-5 text-sm leading-relaxed text-muted">
        Deze offerte is geldig tot {fmtDate(quote.valid_until)}. Alle bedragen zijn inclusief btw.
        Akkoord? Reageer op de e-mail of bel {settings.business_phone || 'ons'}. Dan leggen we de datum definitief vast.
      </footer>
    </>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div><dt className="inline">{label}: </dt><dd className="inline text-ink/90">{children}</dd></div>
  );
}

function SheetSkeleton() {
  return (
    <div role="status">
      <span className="sr-only">Laden</span>
      <div className="flex justify-between gap-8 border-b-2 border-line pb-6"><Skeleton className="h-9 w-56" /><Skeleton className="h-12 w-32" /></div>
      <div className="mt-8 flex justify-between gap-8"><Skeleton className="h-24 w-40" /><Skeleton className="h-24 w-40" /></div>
      <Skeleton className="mt-8 h-40 w-full" />
    </div>
  );
}
