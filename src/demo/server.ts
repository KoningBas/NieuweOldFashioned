// Stands in for the database and the sign-in service of the example version.
// supabase-js calls this instead of the network; it answers from memory, reads
// only. Whatever it does not know it refuses out loud, because a filter that is
// skipped would show rows that do not belong there.

import { toDateOnly } from '../shared/lib/format';
import { buildTables, DEMO_USER_ID, type Row, type Tables } from './tables';

export const REFUSED = 'Dit is een voorbeeldversie. Wijzigen staat uit.';

/** Which column of the child points at the parent. */
const CHILD_OF: Record<string, Record<string, string>> = {
  cocktail_ingredients: { cocktail_menu: 'cocktail_id' },
  packing_templates: { service_packages: 'package_id' },
  packing_template_items: { packing_templates: 'template_id' },
  packing_lists: { quote_requests: 'request_id' },
  packing_list_items: { packing_lists: 'list_id' },
  request_cocktails: { quote_requests: 'request_id', cocktail_menu: 'cocktail_id' },
  quote_requests: { service_packages: 'package_id' },
  quote_activity: { quote_requests: 'request_id' },
  quotes: { quote_requests: 'request_id' },
  quote_lines: { quotes: 'quote_id' },
};

class Refusal extends Error {
  constructor(readonly status: number, readonly code: string, message: string) { super(message); }
}
const has = (object: object, key: string) => Object.prototype.hasOwnProperty.call(object, key);
const unknown = (what: string) => new Refusal(400, 'DEMO', `The example database does not know ${what}`);

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } });

/** Splits on commas that are not inside brackets or quotes. */
function split(text: string): string[] {
  const parts = [''];
  let depth = 0;
  let quoted = false;
  for (const char of text) {
    if (char === '"') quoted = !quoted;
    if (!quoted && char === '(') depth += 1;
    if (!quoted && char === ')') depth -= 1;
    if (char === ',' && depth === 0 && !quoted) parts.push('');
    else parts[parts.length - 1] += char;
  }
  return parts;
}

const inBrackets = (text: string) => {
  const inner = /^\((.*)\)$/s.exec(text)?.[1];
  if (inner === undefined) throw unknown(`the list ${text}`);
  return inner;
};

const UUID = /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i;

/** Negative, zero or positive, by the kind of value in the row. */
function compare(value: unknown, text: string): number {
  if (typeof value === 'number') return value - Number(text);
  if (typeof value === 'string' && /^\d{4}-\d\d-\d\dT/.test(value)) return Date.parse(value) - Date.parse(text);
  const own = String(value);
  return own === text ? 0 : own < text ? -1 : 1;
}

function matchesPattern(value: unknown, pattern: string): boolean {
  const source = pattern.replace(/[.*+?^${}()|[\]\\]/g, (char) => (char === '*' ? char : `\\${char}`)).replace(/[%*]/g, '.*').replace(/_/g, '.');
  return new RegExp(`^${source}$`, 's').test(String(value));
}

type Test = (row: Row) => boolean;

/** `text` is what comes after the column: "eq.new", "not.is.null". As in SQL
 *  nothing compares to an empty value, not even with "not" in front. */
function filter(column: string, text: string): Test {
  const [, not, operator, value] = /^(not\.)?([a-z]+)\.(.*)$/s.exec(text) ?? [];
  const plain = value?.replace(/^"(.*)"$/s, '$1');
  const wanted = operator === 'in' ? split(inBrackets(value)).map((v) => v.replace(/^"(.*)"$/s, '$1')) : [plain];
  if (/(^|_)id$/.test(column) && ['eq', 'neq', 'in'].includes(operator)) {
    const wrong = wanted.find((v) => v && !UUID.test(v));
    if (wrong) throw new Refusal(400, '22P02', `invalid input syntax for type uuid: "${wrong}"`);
  }
  if (operator === 'is') {
    if (!['null', 'true', 'false'].includes(plain)) throw unknown(`the filter ${column}=${text}`);
    return (row) => (String(row[column]) === plain) !== Boolean(not);
  }
  const holds: Record<string, (own: unknown) => boolean> = {
    eq: (own) => compare(own, plain) === 0,
    neq: (own) => compare(own, plain) !== 0,
    gt: (own) => compare(own, plain) > 0,
    gte: (own) => compare(own, plain) >= 0,
    lt: (own) => compare(own, plain) < 0,
    lte: (own) => compare(own, plain) <= 0,
    in: (own) => wanted.some((v) => compare(own, v) === 0),
    like: (own) => matchesPattern(own, plain),
  };
  if (!has(holds, operator ?? '')) throw unknown(`the filter ${column}=${text}`);
  return (row) => row[column] !== null && holds[operator](row[column]) !== Boolean(not);
}

function read(tables: Tables, table: string, query: URLSearchParams): { rows: Row[]; total: number } {
  const rowsOf = (name: string) => {
    if (!has(tables, name)) throw new Refusal(404, 'PGRST205', `The example database has no table ${name}`);
    return tables[name];
  };
  const known = (name: string, column: string) => {
    const [first] = rowsOf(name);
    if (!first || !has(first, column)) throw new Refusal(400, '42703', `column ${name}.${column} does not exist`);
    return column;
  };

  /** Turns "*, items(id)" into a function that builds the row to send. */
  function shape(name: string, select: string): (row: Row) => Row {
    const parts = split(select.replace(/\s/g, '')).map((part): (row: Row) => Row => {
      if (part === '*') return (row) => row;
      const [, embed, inner] = /^([a-z_]+)\((.*)\)$/s.exec(part) ?? [];
      if (!embed) {
        const column = known(name, part);
        return (row) => ({ [column]: row[column] });
      }
      const other = rowsOf(embed);
      const build = shape(embed, inner);
      const toMany = CHILD_OF[embed]?.[name];
      if (toMany) return (row) => ({ [embed]: other.filter((o) => o[toMany] === row.id).map(build) });
      const toOne = CHILD_OF[name]?.[embed];
      if (!toOne) throw new Refusal(400, 'PGRST200', `No relationship between ${name} and ${embed}`);
      return (row) => {
        const parent = other.find((o) => o.id === row[toOne]);
        return { [embed]: parent ? build(parent) : null };
      };
    });
    return (row) => Object.assign({}, ...parts.map((part) => part(row)));
  }

  let hits = [...rowsOf(table)];
  let build = (row: Row) => row;
  let order: { column: string; down: boolean }[] = [];
  let [offset, limit] = [0, Infinity];

  for (const [key, value] of query) {
    if (key === 'select') build = shape(table, value || '*');
    else if (key === 'limit') limit = Number(value);
    else if (key === 'offset') offset = Number(value);
    else if (key === 'order') {
      order = split(value).map((part) => {
        const [, column, direction = 'asc'] = /^([a-z_]+)(?:\.(asc|desc))?$/.exec(part) ?? [];
        if (!column) throw unknown(`the order ${part}`);
        return { column: known(table, column), down: direction === 'desc' };
      });
    } else if (key === 'or') {
      const tests = split(inBrackets(value)).map((part) => {
        const [, column, rest] = /^([a-z_]+)\.(.*)$/s.exec(part) ?? [];
        if (!column) throw unknown(`the filter or=${value}`);
        return filter(known(table, column), rest);
      });
      hits = hits.filter((row) => tests.some((test) => test(row)));
    } else hits = hits.filter(filter(known(table, key), value));
  }

  hits.sort((a, b) => {
    for (const { column, down } of order) {
      const [x, y] = [a[column], b[column]];
      if (x === y) continue;
      // Empty values go last, or first when the order is turned around.
      const difference = x === null ? 1 : y === null ? -1 : compare(x, String(y));
      if (difference !== 0) return down ? -difference : difference;
    }
    return 0;
  });
  return { rows: hits.slice(offset, offset + limit).map(build), total: hits.length };
}

function answerRest(tables: Tables, path: string, query: URLSearchParams, method: string, headers: Headers): Response {
  if (path.startsWith('rpc/') || !['GET', 'HEAD'].includes(method)) throw new Refusal(403, '42501', REFUSED);
  const { rows, total } = read(tables, path, query);
  const count: Record<string, string> = headers.get('Prefer')?.includes('count=exact')
    ? { 'Content-Range': `${rows.length ? `0-${rows.length - 1}` : '*'}/${total}` } : {};
  if (method === 'HEAD') return new Response(null, { status: 200, headers: count });
  if (!headers.get('Accept')?.includes('vnd.pgrst.object')) return json(rows, 200, count);
  if (rows.length !== 1) {
    return json({ code: 'PGRST116', message: `Cannot coerce the result to a single JSON object`, details: `The result contains ${rows.length} rows`, hint: null }, 406);
  }
  return json(rows[0], 200, count);
}

/** Always the same invented person, whatever was typed. Long enough valid that
 *  it is never renewed. */
export function demoSession() {
  const YEAR = 365 * 24 * 60 * 60;
  return {
    access_token: 'voorbeeld', refresh_token: 'voorbeeld', token_type: 'bearer', expires_in: YEAR,
    expires_at: Math.floor(Date.now() / 1000) + YEAR,
    user: {
      id: DEMO_USER_ID, aud: 'authenticated', role: 'authenticated', email: 'beheer@example.com',
      app_metadata: {}, user_metadata: {}, created_at: '2020-01-01T00:00:00Z',
    },
  };
}

function answerAuth(path: string): Response {
  if (path === 'token') return json(demoSession());
  if (path === 'user') return json(demoSession().user);
  if (path === 'logout') return new Response(null, { status: 204 });
  throw unknown(`the sign-in step ${path}`);
}

/** Rows cannot change after this, not even by accident. */
const freeze = (tables: Tables): Tables => Object.freeze(Object.fromEntries(
  Object.entries(tables).map(([name, rows]) => [name, Object.freeze(rows.map((row) => Object.freeze({ ...row })))]),
));

export function createDemoFetch(build: (now: Date) => Tables = buildTables): typeof fetch {
  let day = '';
  let tables: Tables = {};

  return async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : input);
    const today = toDateOnly(new Date());
    // An app that stays open overnight moves along with the date.
    if (day !== today) { day = today; tables = freeze(build(new Date())); }
    const [, service, path] = /^\/(rest|auth)\/v1\/(.+)$/.exec(url.pathname) ?? [];
    try {
      if (service === 'auth') return answerAuth(path);
      if (service !== 'rest') throw unknown(`the address ${url.pathname}`);
      return answerRest(tables, path, url.searchParams, init?.method ?? 'GET', new Headers(init?.headers));
    } catch (cause) {
      if (!(cause instanceof Refusal)) throw cause;
      // A refused change is what this version is for; a question it does not
      // understand is a mistake in this file. A bad id is neither.
      if (!['42501', '22P02'].includes(cause.code)) console.error(cause.message);
      return json({ code: cause.code, message: cause.message, details: null, hint: null }, cause.status);
    }
  };
}

/** Keeps the session in the page only: signed in again after every reload. */
export function demoStorage(key: string) {
  const stored = new Map([[key, JSON.stringify(demoSession())]]);
  return {
    getItem: (name: string) => stored.get(name) ?? null,
    setItem: (name: string, value: string) => { stored.set(name, value); },
    removeItem: (name: string) => { stored.delete(name); },
  };
}
