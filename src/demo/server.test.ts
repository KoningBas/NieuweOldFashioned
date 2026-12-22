import { createClient } from '@supabase/supabase-js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDemoFetch, demoStorage, REFUSED } from './server';
import { DEMO_USER_ID, type Tables } from './tables';

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

/** Small enough to know every answer by heart. */
const small = (): Tables => ({
  service_packages: [{ id: uuid(1), package_name: 'Borrel' }, { id: uuid(2), package_name: 'Workshop' }],
  packing_templates: [
    { id: uuid(10), package_id: null, name: 'Basis' },
    { id: uuid(11), package_id: uuid(1), name: 'Borrel' },
  ],
  packing_template_items: [
    { id: uuid(20), template_id: uuid(11), name: 'Shaker' },
    { id: uuid(21), template_id: uuid(11), name: 'IJs' },
  ],
  quote_requests: [
    { id: uuid(30), package_id: uuid(1), status: 'new', guest_count: 9, event_date: '2026-03-01', note: null, created_at: '2026-01-05T10:00:00.000Z' },
    { id: uuid(31), package_id: uuid(2), status: 'paid', guest_count: 80, event_date: '2026-02-01', note: 'Achterom (poort)', created_at: '2026-01-07T10:00:00.000Z' },
    { id: uuid(32), package_id: null, status: 'new', guest_count: 110, event_date: '2026-04-01', note: 'Trap', created_at: '2026-01-09T10:00:00.000Z' },
  ],
});

const connect = (build?: () => Tables) => createClient('https://voorbeeld.invalid', 'voorbeeld', {
  global: { fetch: createDemoFetch(build) },
  auth: { storageKey: 'sessie', storage: demoStorage('sessie'), autoRefreshToken: false, detectSessionInUrl: false },
});
const db = connect(small);
const guests = (rows: unknown) => (rows as { guest_count: number }[]).map((r) => r.guest_count);

const loud = vi.spyOn(console, 'error');
beforeEach(() => { loud.mockReset(); });
afterEach(() => { vi.unstubAllGlobals(); });

describe('reading', () => {
  it.each([
    ['eq', () => db.from('quote_requests').select('*').eq('status', 'new'), [9, 110]],
    ['in', () => db.from('quote_requests').select('*').in('id', [uuid(30), uuid(31)]), [9, 80]],
    ['in, with nothing in it', () => db.from('quote_requests').select('*').in('id', []), []],
    ['gte on a date', () => db.from('quote_requests').select('*').gte('event_date', '2026-03-01'), [9, 110]],
    ['gte on a moment written with an offset', () => db.from('quote_requests').select('*').gte('created_at', '2026-01-07T11:00:00+01:00'), [80, 110]],
    ['gte on a number, not on its text', () => db.from('quote_requests').select('*').gte('guest_count', 80), [80, 110]],
    ['is null', () => db.from('quote_requests').select('*').is('note', null), [9]],
    ['not is null', () => db.from('quote_requests').select('*').not('note', 'is', null), [80, 110]],
    ['like, with brackets in it', () => db.from('quote_requests').select('*').like('note', 'Achterom (%)'), [80]],
    ['or', () => db.from('quote_requests').select('*').or(`package_id.eq.${uuid(1)},package_id.is.null`), [9, 110]],
    ['two filters together', () => db.from('quote_requests').select('*').eq('status', 'new').gte('guest_count', 50), [110]],
    ['order and limit', () => db.from('quote_requests').select('*').order('event_date', { ascending: false }).limit(2), [110, 9]],
  ])('%s', async (_name, ask, expected) => {
    const { data, error } = await ask();
    expect(error).toBeNull();
    expect(guests(data)).toEqual(expected);
  });

  it('sends only the columns that were asked for', async () => {
    const { data } = await db.from('service_packages').select('id, package_name').eq('id', uuid(2));
    expect(data).toEqual([{ id: uuid(2), package_name: 'Workshop' }]);
    expect((await db.from('service_packages').select('package_name').limit(1)).data).toEqual([{ package_name: 'Borrel' }]);
  });

  it('embeds children as a list, two levels deep', async () => {
    const { data } = await db.from('service_packages').select('*, packing_templates(packing_template_items(id))');
    expect(data?.[0]).toMatchObject({
      package_name: 'Borrel', packing_templates: [{ packing_template_items: [{ id: uuid(20) }, { id: uuid(21) }] }],
    });
    expect(data?.[1].packing_templates).toEqual([]);
  });

  it('embeds a parent as one row, or null', async () => {
    const { data } = await db.from('quote_requests').select('guest_count, service_packages(package_name)');
    expect(data?.map((r) => r.service_packages)).toEqual([{ package_name: 'Borrel' }, { package_name: 'Workshop' }, null]);
  });

  it('single wants exactly one row, maybeSingle at most one', async () => {
    const one = db.from('quote_requests').select('*');
    expect((await one.eq('id', uuid(31)).single()).data?.guest_count).toBe(80);
    expect((await db.from('quote_requests').select('*').eq('id', uuid(99)).single()).error?.code).toBe('PGRST116');
    expect((await db.from('quote_requests').select('*').single()).error?.code).toBe('PGRST116');
    expect(await db.from('quote_requests').select('*').eq('id', uuid(99)).maybeSingle()).toMatchObject({ data: null, error: null });
    expect((await db.from('quote_requests').select('*').maybeSingle()).error?.code).toBe('PGRST116');
  });

  it('counts, with and without the rows', async () => {
    expect(await db.from('quote_requests').select('id', { count: 'exact', head: true }).eq('status', 'new')).toMatchObject({ count: 2, data: null });
    expect((await db.from('quote_requests').select('id', { count: 'exact', head: true }).eq('status', 'quoted')).count).toBe(0);
    const { data, count } = await db.from('quote_requests').select('id', { count: 'exact' }).limit(1);
    expect([data?.length, count]).toEqual([1, 3]);
  });

  it('refuses half an address the way the database does, without noise', async () => {
    expect((await db.from('quote_requests').select('*').eq('id', 'abc').maybeSingle()).error?.code).toBe('22P02');
    expect(loud).not.toHaveBeenCalled();
  });
});

describe('what it does not know', () => {
  it.each([
    ['a table', () => db.from('invoices').select('*')],
    ['a column', () => db.from('quote_requests').select('colour')],
    ['a column in a filter', () => db.from('quote_requests').select('*').eq('colour', 'red')],
    ['a column in the order', () => db.from('quote_requests').select('*').order('colour')],
    ['a filter', () => db.from('quote_requests').select('*').ilike('note', '%trap%')],
    ['a filter inside or', () => db.from('quote_requests').select('*').or('note.fts.trap,note.is.null')],
    ['a relation', () => db.from('service_packages').select('*, packing_template_items(id)')],
  ])('refuses %s out loud', async (_name, ask) => {
    const { data, error } = await ask();
    expect(data).toBeNull();
    expect(error?.message).toBeTruthy();
    expect(loud).toHaveBeenCalled();
  });
});

describe('changing', () => {
  it('refuses every write and keeps every row as it was', async () => {
    const real = connect();
    const everything = async () => Promise.all(
      ['quote_requests', 'quotes', 'quote_lines', 'quote_activity', 'packing_lists', 'packing_list_items', 'blocked_dates', 'service_settings']
        .map(async (table) => (await real.from(table).select('*')).data),
    );
    const before = await everything();
    expect(before.every((rows) => rows!.length > 0)).toBe(true);

    const id = before[0]![0].id;
    const answers = await Promise.all([
      real.from('quote_requests').insert({ full_name: 'Test' }),
      real.from('quote_requests').insert([{ full_name: 'Test' }]).select().single(),
      real.from('quote_requests').update({ status: 'paid' }).eq('id', id),
      real.from('quote_requests').update({ status: 'paid' }).eq('id', id).select('id'),
      real.from('service_settings').upsert({ id, iban: 'x' }),
      real.from('packing_list_items').delete().eq('list_id', id),
      real.rpc('next_document_number', { kind: 'quote' }),
      real.rpc('next_document_number', {}, { get: true }),
    ]);
    for (const { data, error } of answers) {
      expect(data).toBeNull();
      expect(error).toMatchObject({ code: '42501', message: REFUSED });
    }
    expect(await everything()).toEqual(before);
    expect(loud).not.toHaveBeenCalled();
  });

  it('does not hand out its own rows', async () => {
    const { data } = await db.from('service_packages').select('*').eq('id', uuid(1)).single();
    data.package_name = 'Anders';
    expect((await db.from('service_packages').select('*').eq('id', uuid(1)).single()).data.package_name).toBe('Borrel');
  });
});

describe('signing in', () => {
  it('starts signed in, goes out, and comes back with anything filled in', async () => {
    const real = connect();
    const { data: { session } } = await real.auth.getSession();
    expect(session?.user).toMatchObject({ id: DEMO_USER_ID, email: 'beheer@example.com' });
    expect((await real.from('admin_users').select('id').eq('user_id', DEMO_USER_ID).maybeSingle()).data).toBeTruthy();

    expect((await real.auth.signOut()).error).toBeNull();
    expect((await real.auth.getSession()).data.session).toBeNull();

    const { data, error } = await real.auth.signInWithPassword({ email: 'wie@example.com', password: 'maakt niet uit' });
    expect(error).toBeNull();
    // The invented account, never what was typed.
    expect(data.user?.email).toBe('beheer@example.com');
  });

  it('never goes on the network', async () => {
    const network = vi.fn();
    vi.stubGlobal('fetch', network);
    const real = connect();
    await real.from('quotes').select('*');
    await real.auth.signInWithPassword({ email: 'wie@example.com', password: 'x' });
    expect(network).not.toHaveBeenCalled();
  });
});
