// Everything about one request. The header says who, when and how far along,
// and holds what you need at any moment: call, mail, next step.

import { useState } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { supabase } from '../../shared/lib/supabase';
import { IconInbox, IconMail, IconPhone } from '../components/icons';
import { StatusActions } from '../components/StatusActions';
import { AdminLayout } from '../layout/AdminLayout';
import { invalidateNavCounts } from '../layout/navCounts';
import { logActivity } from '../lib/activity';
import { SaveStatusProvider } from '../lib/saveState';
import { unwrap, useLoad } from '../lib/useLoad';
import { updateOnce } from '../lib/write';
import { Button } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';
import { ErrorState } from '../ui/ErrorState';
import { Facts } from '../ui/Facts';
import { SaveIndicator } from '../ui/SaveIndicator';
import { Skeleton, SkeletonList } from '../ui/Skeleton';
import { StatusBadge } from '../ui/StatusBadge';
import { Tabs } from '../ui/Tabs';
import { useToast } from '../ui/Toast';
import { formatDateNL } from '../../shared/lib/format';
import { isDead, normalizeStatus, STATUS_CHAIN, STATUS_LABELS, type CanonicalStatus } from '../../shared/lib/workflow';
import { CocktailsTab } from './tabs/CocktailsTab';
import { OverviewTab } from './tabs/OverviewTab';
import { PackingTab } from './tabs/PackingTab';
import { QuoteTab } from './tabs/QuoteTab';
import type { QuoteRequest } from '../../shared/types/db';

const TABS = [
  { id: 'overzicht', label: 'Overzicht' },
  { id: 'offerte', label: 'Offerte' },
  { id: 'cocktails', label: 'Cocktails' },
  { id: 'paklijst', label: 'Paklijst' },
] as const;
type TabId = (typeof TABS)[number]['id'];

const BACK = { to: '/aanvragen', label: 'Aanvragen' };

/** Postgres refuses an id that is not a uuid; for you that is the same as gone. */
const NOT_AN_ID = '22P02';

async function load(id: string): Promise<{ request: QuoteRequest | null; packageName: string }> {
  const res = await supabase.from('quote_requests').select('*').eq('id', id).maybeSingle();
  if (res.error?.code === NOT_AN_ID) return { request: null, packageName: '' };
  const request: QuoteRequest | null = unwrap(res);
  if (!request) return { request: null, packageName: '' };
  const pkg = unwrap(await supabase.from('service_packages').select('package_name').eq('id', request.package_id).maybeSingle());
  return { request, packageName: pkg?.package_name ?? '' };
}

export function RequestDetail() {
  const { id = '' } = useParams<{ id: string }>();
  const { data, error, loading, reload, setData } = useLoad(() => load(id), [id]);

  if (data?.request) {
    return (
      <SaveStatusProvider key={id}>
        <Detail
          request={data.request}
          packageName={data.packageName}
          onPatch={(patch) => setData((d) => ({ ...d, request: d.request && { ...d.request, ...patch } }))}
        />
      </SaveStatusProvider>
    );
  }
  if (data) {
    return (
      <AdminLayout title="Aanvraag niet gevonden" back={BACK}>
        <EmptyState icon={IconInbox} title="Deze aanvraag bestaat niet" action={<Button to={BACK.to}>Naar alle aanvragen</Button>}>
          De link klopt niet, of de aanvraag is verwijderd.
        </EmptyState>
      </AdminLayout>
    );
  }
  return (
    <AdminLayout title="Aanvraag" back={BACK}>
      {error ? <ErrorState title="Aanvraag laden lukt niet" onRetry={() => void reload()} busy={loading} /> : (
        <div className="flex flex-col gap-6">
          <Skeleton className="h-5 w-56 max-w-full" />
          <Skeleton className="h-11 w-full max-w-md" />
          <SkeletonList rows={5} />
        </div>
      )}
    </AdminLayout>
  );
}

function Detail({ request, packageName, onPatch }: {
  request: QuoteRequest;
  packageName: string;
  onPatch: (patch: Partial<QuoteRequest>) => void;
}) {
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const wanted = params.get('tab');
  // "tijdlijn" is what the first tab used to be called.
  const tab: TabId = TABS.find((t) => t.id === wanted)?.id ?? 'overzicht';

  // A tab you opened stays, so an edit in it is not cut off by switching.
  const [opened, setOpened] = useState<TabId[]>([tab]);
  if (!opened.includes(tab)) setOpened([...opened, tab]);
  /** Goes up when the app itself wrote a line in the timeline. */
  const [logged, setLogged] = useState(0);
  const onLogged = () => setLogged((n) => n + 1);

  function selectTab(next: TabId) {
    // Replaced, so going back leads to the list and not through the tabs.
    setParams(next === 'overzicht' ? {} : { tab: next }, { replace: true, state: location.state });
  }

  async function writeStatus(from: CanonicalStatus, to: CanonicalStatus): Promise<boolean> {
    const outcome = await updateOnce('quote_requests', request.id, { status: to });
    if (outcome !== 'stored') {
      toast.error(outcome === 'failed'
        ? `Status wijzigen lukt niet. De aanvraag staat nog op ${STATUS_LABELS[from].toLowerCase()}.`
        : 'De app krijgt geen antwoord en weet niet of de status is gewijzigd. Probeer het opnieuw zodra je verbinding hebt.');
      return false;
    }
    onPatch({ status: to });
    invalidateNavCounts();
    if (await logActivity(request.id, 'system', `Status gewijzigd: ${STATUS_LABELS[from]} → ${STATUS_LABELS[to]}`)) onLogged();
    return true;
  }

  async function changeStatus(to: CanonicalStatus) {
    const from = normalizeStatus(request.status);
    if (!await writeStatus(from, to)) return;
    const text = `Status is nu ${STATUS_LABELS[to].toLowerCase()}`;
    const forward = !isDead(from) && !isDead(to) && STATUS_CHAIN.indexOf(to) > STATUS_CHAIN.indexOf(from);
    if (forward) toast.undo(text, async () => { await writeStatus(to, from); });
    else toast.success(text);
  }

  /** The list you came from still has its filters and scroll position. */
  const cameFromList = Boolean((location.state as { fromList?: boolean } | null)?.fromList);

  return (
    <AdminLayout
      title={request.full_name}
      back={{
        ...BACK,
        onClick: (e) => {
          if (!cameFromList || e.metaKey || e.ctrlKey || e.shiftKey) return;
          e.preventDefault();
          void navigate(-1);
        },
      }}
      meta={(
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <Facts items={[request.event_type, formatDateNL(request.event_date)]} />
          <StatusBadge status={request.status} />
        </span>
      )}
      fillActions
      actions={(
        <>
          {request.phone && (
            <Button compact icon={IconPhone} href={`tel:${request.phone.replace(/[^\d+]/g, '')}`} title={`Bellen: ${request.phone}`}>Bellen</Button>
          )}
          {request.email && (
            <Button compact icon={IconMail} href={`mailto:${request.email}`} title={`Mailen: ${request.email}`}>Mailen</Button>
          )}
          {/* The other tabs have a main action of their own. */}
          <StatusActions request={request} primary={tab === 'overzicht'} onChange={changeStatus} />
        </>
      )}
    >
      <Tabs label="Onderdelen van de aanvraag" items={TABS} value={tab} onChange={selectTab}>
        {TABS.filter((t) => opened.includes(t.id)).map((t) => (
          <div key={t.id} hidden={t.id !== tab}>
            {t.id === 'overzicht' && <OverviewTab request={request} packageName={packageName} logged={logged} onPatch={onPatch} />}
            {t.id === 'offerte' && <QuoteTab request={request} packageName={packageName} onLogged={onLogged} writeStatus={writeStatus} />}
            {t.id === 'cocktails' && <CocktailsTab request={request} onSaved={(at) => onPatch({ cocktails_updated_at: at })} />}
            {t.id === 'paklijst' && <PackingTab request={request} onLogged={onLogged} onOpenCocktails={() => selectTab('cocktails')} />}
          </div>
        ))}
      </Tabs>
      <SaveIndicator />
    </AdminLayout>
  );
}
