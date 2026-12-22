// One day: is it free, what is on it, and blocking or unblocking it.

import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { formatDateLongNL, formatEuro } from '../../../shared/lib/format';
import { Button } from '../../ui/Button';
import { Sheet } from '../../ui/Sheet';
import { StatusBadge } from '../../ui/StatusBadge';
import { TextField } from '../../ui/TextField';
import { IconAlert, IconBlock, IconMail, IconPhone } from '../icons';
import type { AgendaDay, AgendaEvent } from './data';
import { capitalize, dayState, kindOf } from './days';

interface Props {
  /** Null closes the sheet. */
  day: AgendaDay | null;
  packageNames: Map<string, string>;
  onClose: () => void;
  /** Both resolve to whether it worked; the caller reports it. */
  onBlock: (date: string, reason: string) => Promise<boolean>;
  onUnblock: (day: AgendaDay) => Promise<boolean>;
}

export function DaySheet({ day, onClose, ...rest }: Props) {
  return (
    <Sheet open={day !== null} title={day ? capitalize(formatDateLongNL(day.date)) : ''} onClose={onClose}>
      {day && <DayContent key={day.date} day={day} {...rest} />}
    </Sheet>
  );
}

function DayContent({ day, packageNames, onBlock, onUnblock }: Omit<Props, 'day' | 'onClose'> & { day: AgendaDay }) {
  const { events, block } = day;
  const [busy, setBusy] = useState(false);
  const status = useRef<HTMLDivElement>(null);

  // Blocking swaps the form for the notice and the other way round; the button
  // that had focus is gone then.
  const blocked = block !== null;
  const before = useRef(blocked);
  useEffect(() => {
    if (before.current === blocked) return;
    before.current = blocked;
    if (document.activeElement === document.body || document.activeElement?.tagName === 'DIALOG') {
      status.current?.focus({ preventScroll: true });
    }
  }, [blocked]);

  async function run(work: () => Promise<boolean>) {
    setBusy(true);
    const ok = await work();
    setBusy(false);
    return ok;
  }

  return (
    <div className="flex flex-col gap-6">
      <div ref={status} tabIndex={-1} className="outline-none">
        <Summary day={day} />
        {block && (
          <Button className="mt-4" busy={busy} onClick={() => void run(() => onUnblock(day))}>Blokkade opheffen</Button>
        )}
      </div>

      {events.length > 0 && (
        <ul className="flex flex-col border-t border-line">
          {events.map((e) => (
            <EventDetails key={e.id} event={e} packageName={packageNames.get(e.package_id)} main={events.length === 1} />
          ))}
        </ul>
      )}

      {!block && <BlockForm day={day} busy={busy} onSubmit={(reason) => run(() => onBlock(day.date, reason))} />}
    </div>
  );
}

function Summary({ day }: { day: AgendaDay }) {
  const { block, events } = day;
  if (block) {
    return (
      <p className="flex items-start gap-2 text-body text-ink">
        <IconBlock size={20} className="mt-0.5 shrink-0 text-muted" />
        <span className="min-w-0 break-words">
          Geblokkeerd{block.reason && `: ${block.reason}`}
          <span className="block text-small text-muted">Klanten kunnen deze dag niet kiezen.</span>
        </span>
      </p>
    );
  }
  const state = dayState(day);
  const text = {
    booked: 'Deze dag is geboekt.',
    closed: 'Je bent op deze dag gesloten volgens je openingstijden.',
    free: events.length > 0 ? 'Deze dag is nog vrij: er is nog niets geboekt.' : 'Deze dag is vrij.',
  }[state as Exclude<typeof state, 'blocked'>];
  return <p className="text-body text-prose">{text}</p>;
}

function EventDetails({ event: e, packageName, main }: {
  event: AgendaEvent;
  packageName: string | undefined;
  /** The only event of the day: opening it is what you came for. */
  main: boolean;
}) {
  return (
    <li className="border-b border-line py-5">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <h3 className="min-w-0 break-words text-title">{e.full_name}</h3>
        <StatusBadge status={e.status} />
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3">
        <Fact label="Tijd">{e.event_time ? `${e.event_time.slice(0, 5)} uur` : 'Nog niet bekend'}</Fact>
        <Fact label="Plaats">{e.event_city}</Fact>
        <Fact label="Evenement">{e.event_type}</Fact>
        <Fact label="Gasten">{e.guest_count}</Fact>
        <Fact label="Pakket">{packageName ?? 'Onbekend'}</Fact>
        <Fact label="Geschat">{formatEuro(e.estimated_total)}</Fact>
        {e.phone && <Fact label="Telefoon">{e.phone}</Fact>}
        <Fact label="E-mail" wide>{e.email}</Fact>
        {e.special_requests && <Fact label="Bijzondere verzoeken" wide>{e.special_requests}</Fact>}
      </dl>
      <div className="mt-4 grid grid-cols-2 gap-2 md:flex">
        <Button variant={main ? 'primary' : 'secondary'} className="col-span-2" to={`/aanvragen/${e.id}`} aria-label={`Open aanvraag van ${e.full_name}`}>
          Open aanvraag
        </Button>
        {e.phone && (
          <Button icon={IconPhone} href={`tel:${e.phone.replace(/[^\d+]/g, '')}`} aria-label={`Bellen met ${e.full_name}`}>
            Bellen
          </Button>
        )}
        <Button icon={IconMail} href={`mailto:${e.email}`} aria-label={`Mailen naar ${e.full_name}`}>Mailen</Button>
      </div>
    </li>
  );
}

function Fact({ label, wide = false, children }: { label: string; wide?: boolean; children: ReactNode }) {
  return (
    <div className={`min-w-0 ${wide ? 'col-span-2' : ''}`}>
      <dt className="text-small text-muted">{label}</dt>
      <dd className="break-words text-body text-ink">{children}</dd>
    </div>
  );
}

function BlockForm({ day, busy, onSubmit }: {
  day: AgendaDay;
  busy: boolean;
  onSubmit: (reason: string) => Promise<boolean>;
}) {
  const [reason, setReason] = useState('');
  const headingId = useId();
  const booked = day.events.filter((e) => kindOf(e.status) === 'booked').map((e) => e.full_name);

  return (
    <form
      aria-labelledby={headingId}
      onSubmit={(e: FormEvent) => { e.preventDefault(); void onSubmit(reason); }}
      className="flex flex-col gap-3"
    >
      <h3 id={headingId} className="text-title">Dag blokkeren</h3>
      {booked.length > 0 ? (
        <p className="flex items-start gap-2 text-body text-ink">
          <IconAlert size={20} className="mt-0.5 shrink-0 text-danger" />
          <span className="min-w-0 break-words">
            {booked.join(', ').replace(/, (?=[^,]*$)/, ' en ')} {booked.length === 1 ? 'is' : 'zijn'} op deze dag geboekt.
            Blokkeren zegt die {booked.length === 1 ? 'boeking' : 'boekingen'} niet af.
          </span>
        </p>
      ) : (
        <p className="text-body text-prose">
          Klanten kunnen de dag dan niet meer kiezen.
          {day.events.length > 0 && ' De aanvragen van deze dag blijven staan.'}
        </p>
      )}
      <TextField
        label="Reden" optional value={reason} onChange={setReason}
        placeholder="Bijvoorbeeld vakantie" hint="Staat niet op de website." autoComplete="off"
      />
      <Button type="submit" busy={busy} variant={day.events.length === 0 ? 'primary' : 'secondary'} className="self-start">
        Dag blokkeren
      </Button>
    </form>
  );
}
