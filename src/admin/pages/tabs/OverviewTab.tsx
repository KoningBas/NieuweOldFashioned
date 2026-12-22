// Who, what, where, your own note, and everything that was said and done.

import { useState, type ReactNode } from 'react';
import { supabase } from '../../../shared/lib/supabase';
import { unsavedValue, useAutosave } from '../../lib/saveState';
import { Facts } from '../../ui/Facts';
import { TextArea } from '../../ui/TextArea';
import { formatDateLongNL, formatEuro } from '../../../shared/lib/format';
import { TimelineTab } from './TimelineTab';
import type { QuoteRequest } from '../../../shared/types/db';

interface Props {
  request: QuoteRequest;
  packageName: string;
  logged: number;
  onPatch: (patch: Partial<QuoteRequest>) => void;
}

const LINK = '-my-2.5 inline-flex min-h-11 min-w-0 items-center break-all rounded-field text-gold-light underline underline-offset-4 hover:text-ink';

export function OverviewTab({ request, packageName, logged, onPatch }: Props) {
  const noteKey = `notitie-${request.id}`;
  const [note, setNote] = useState(() => unsavedValue<string>(noteKey) ?? request.internal_notes ?? '');
  useAutosave({
    key: noteKey,
    what: `notitie bij ${request.full_name}`,
    value: note,
    save: async (text) => {
      const value = text || null;
      const { error } = await supabase.from('quote_requests').update({ internal_notes: value }).eq('id', request.id);
      if (error) {
        console.error('Failed to save note', error);
        return 'Notitie opslaan lukt niet.';
      }
      onPatch({ internal_notes: value });
      return null;
    },
  });

  const place = [request.event_address, request.event_city, request.event_postcode].filter(Boolean).join(', ');
  const time = request.event_time ? `, ${request.event_time.slice(0, 5)} uur` : '';

  return (
    <div className="grid gap-8 xl:grid-cols-2 xl:gap-12">
      <div className="flex min-w-0 flex-col gap-6">
        <section aria-labelledby="gegevens">
          <h2 id="gegevens" className="text-title">Gegevens</h2>
          <dl className="mt-1">
            <Fact label="Datum">{formatDateLongNL(request.event_date)}{time}</Fact>
            <Fact label="Locatie"><Facts items={[place, `${request.distance_km} km`]} /></Fact>
            <Fact label="Aantallen"><Facts items={[`${request.guest_count} gasten`, `${request.cocktail_count} cocktails`]} /></Fact>
            <Fact label="Pakket"><Facts items={[packageName || 'Onbekend', request.arrangement]} /></Fact>
            <Fact label="Geschat">
              {formatEuro(request.estimated_total)} <span className="text-small text-muted">berekend op de website</span>
            </Fact>
            <Fact label="Telefoon">
              {request.phone ? <a href={`tel:${request.phone.replace(/[^\d+]/g, '')}`} className={LINK}>{request.phone}</a> : 'Niet ingevuld'}
            </Fact>
            <Fact label="E-mail">
              {request.email ? <a href={`mailto:${request.email}`} className={LINK}>{request.email}</a> : 'Niet ingevuld'}
            </Fact>
            {request.special_requests && (
              <Fact label="Wensen"><span className="whitespace-pre-line">{request.special_requests}</span></Fact>
            )}
          </dl>
        </section>

        <TextArea label="Interne notitie" hint="De klant ziet dit niet." value={note} onChange={setNote} rows={3} />
      </div>

      <TimelineTab requestId={request.id} logged={logged} />
    </div>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[5rem_minmax(0,1fr)] gap-x-4 border-b border-line py-3 sm:grid-cols-[8rem_minmax(0,1fr)]">
      <dt className="text-small leading-6 text-muted">{label}</dt>
      <dd className="min-w-0 break-words text-body text-ink">{children}</dd>
    </div>
  );
}
