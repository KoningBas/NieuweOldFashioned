// Contact with the customer: write down a call, mail, message or note, and read
// back what happened. Status changes and quotes add their own lines.

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { supabase } from '../../../shared/lib/supabase';
import { logActivity } from '../../lib/activity';
import { unwrap, useLoad } from '../../lib/useLoad';
import { useUnsavedForm } from '../../lib/useUnsavedForm';
import { IconChat, IconClock, IconMail, IconNote, IconPhone } from '../../components/icons';
import { Button, type IconType } from '../../ui/Button';
import { EmptyState } from '../../ui/EmptyState';
import { ErrorState } from '../../ui/ErrorState';
import { SkeletonList } from '../../ui/Skeleton';
import { TextArea } from '../../ui/TextArea';
import { useToast } from '../../ui/Toast';
import type { ActivityKind, QuoteActivity } from '../../../shared/types/db';

type ContactKind = Exclude<ActivityKind, 'system'>;

const KINDS: Record<ContactKind, { label: string; icon: IconType }> = {
  call: { label: 'Gebeld', icon: IconPhone },
  email: { label: 'Gemaild', icon: IconMail },
  whatsapp: { label: 'WhatsApp', icon: IconChat },
  note: { label: 'Notitie', icon: IconNote },
};

const STAMP = new Intl.DateTimeFormat('nl-NL', {
  weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
});

export function TimelineTab({ requestId, logged }: { requestId: string; logged: number }) {
  const { data: entries, error, loading, reload, setData } = useLoad<QuoteActivity[]>(async () => unwrap(await supabase
    .from('quote_activity').select('*')
    .eq('request_id', requestId)
    .order('created_at', { ascending: false })) ?? [], [requestId]);

  const seen = useRef(logged);
  useEffect(() => {
    if (seen.current === logged) return;
    seen.current = logged;
    void reload();
  }, [logged, reload]);

  const toast = useToast();
  const [kind, setKind] = useState<ContactKind | null>(null);

  return (
    <section aria-labelledby="contact" className="min-w-0">
      <h2 id="contact" className="mb-3 text-title">Contact</h2>
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        {(Object.keys(KINDS) as ContactKind[]).map((k) => (
          <Button
            key={k}
            icon={KINDS[k].icon}
            aria-pressed={kind === k}
            className={kind === k ? 'bg-gold/15 text-gold-light' : ''}
            onClick={() => setKind(k)}
          >
            {KINDS[k].label}
          </Button>
        ))}
      </div>
      {kind && (
        <Composer
          kind={kind}
          requestId={requestId}
          onCancel={() => setKind(null)}
          onSaved={(entry) => {
            setData((list) => [entry, ...list]);
            setKind(null);
            toast.success(`${KINDS[kind].label} vastgelegd`);
          }}
        />
      )}

      <div className="mt-6">
        {!entries && error ? <ErrorState title="Tijdlijn laden lukt niet" onRetry={() => void reload()} busy={loading} />
          : !entries ? <SkeletonList rows={3} />
          : entries.length === 0 ? (
            <EmptyState title="Nog geen contact" icon={IconChat}>
              Heb je gebeld of gemaild? Leg het hierboven vast, dan weet je later wat er is afgesproken.
            </EmptyState>
          ) : (
            <ol aria-label="Tijdlijn" className="flex flex-col gap-5">
              {entries.map((entry) => <Entry key={entry.id} entry={entry} />)}
            </ol>
          )}
      </div>
    </section>
  );
}

function Entry({ entry }: { entry: QuoteActivity }) {
  const contact = entry.kind === 'system' ? null : KINDS[entry.kind];
  const Icon = contact?.icon ?? IconClock;
  return (
    <li className="flex gap-3">
      <Icon size={18} className={`mt-0.5 shrink-0 ${contact ? 'text-gold-light' : 'text-muted'}`} />
      <div className="min-w-0 flex-1">
        <p className={`whitespace-pre-line break-words text-body ${contact ? 'text-ink' : 'text-prose'}`}>
          {contact && <span className="font-medium">{contact.label}{entry.body && ': '}</span>}
          {entry.body}
        </p>
        <p className="text-small text-muted">{STAMP.format(new Date(entry.created_at))}</p>
      </div>
    </li>
  );
}

function Composer({ kind, requestId, onCancel, onSaved }: {
  kind: ContactKind;
  requestId: string;
  onCancel: () => void;
  onSaved: (entry: QuoteActivity) => void;
}) {
  const [body, setBody] = useState('');
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const text = body.trim();
  useUnsavedForm(text !== '');
  // Opened by a button, so the next thing you do is type.
  useEffect(() => { form.current?.querySelector('textarea')?.focus(); }, []);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    // A bare "Gebeld" says enough; an empty note does not.
    if (kind === 'note' && !text) { setProblem('Schrijf eerst je notitie.'); return; }
    setSaving(true);
    setProblem(null);
    const saved = await logActivity(requestId, kind, text);
    setSaving(false);
    if (!saved) { setProblem('Vastleggen lukt niet. Je tekst staat er nog, probeer het opnieuw.'); return; }
    // Shown right away; the real row comes with the next load.
    onSaved({ id: `new-${Date.now()}`, request_id: requestId, kind, body: text, created_at: new Date().toISOString() });
  }

  return (
    <form ref={form} noValidate onSubmit={(e) => void save(e)} className="mt-4 flex flex-col gap-3">
      <TextArea
        label={kind === 'note' ? 'Notitie' : 'Wat is er besproken?'}
        optional={kind !== 'note'}
        value={body}
        onChange={setBody}
        error={problem}
      />
      <div className="flex flex-wrap gap-3">
        <Button type="submit" busy={saving}>{KINDS[kind].label} vastleggen</Button>
        <Button variant="quiet" onClick={onCancel} disabled={saving}>Annuleren</Button>
      </div>
    </form>
  );
}
