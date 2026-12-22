import { afterEach, beforeEach, expect, it, vi } from 'vitest';

vi.stubEnv('VITE_SUPABASE_URL', 'http://db.test');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'key');
const { withLimit } = await import('./supabase');

/** Never answers, but listens to being stopped, as the browser does. */
const silent = vi.fn<typeof fetch>((_input, init) => new Promise((_resolve, reject) => {
  init?.signal?.addEventListener('abort', () => reject(new DOMException('stopped', 'AbortError')));
}));
const outcome = (run: Promise<unknown>) => {
  const seen = { is: 'waiting' };
  run.then(() => { seen.is = 'answered'; }, (e: Error) => { seen.is = e.name; });
  return seen;
};

beforeEach(() => { vi.useFakeTimers(); silent.mockClear(); });
afterEach(() => { vi.useRealTimers(); });

it('gives up on a data request after twenty seconds', async () => {
  const seen = outcome(withLimit(silent)('http://db.test/rest/v1/quotes?select=*', { method: 'PATCH' }));
  await vi.advanceTimersByTimeAsync(19_900);
  expect(seen.is).toBe('waiting');
  await vi.advanceTimersByTimeAsync(200);
  // This name matters: on any other error supabase-js tries a read again.
  expect(seen.is).toBe('AbortError');
});

it('leaves everything around signing in alone', async () => {
  for (const url of ['http://db.test/auth/v1/token?grant_type=refresh_token', 'http://db.test/rest/v1/admin_users?select=id']) {
    const seen = outcome(withLimit(silent)(url));
    await vi.advanceTimersByTimeAsync(120_000);
    expect(seen.is).toBe('waiting');
    expect(silent.mock.lastCall?.[1]?.signal).toBeUndefined();
  }
});

it('also ends an answer that stops halfway', async () => {
  const send = vi.fn<typeof fetch>(async (_input, init) => new Response(new ReadableStream({
    start(c) { init?.signal?.addEventListener('abort', () => c.error(new DOMException('stopped', 'AbortError'))); },
  })));
  const answer = await withLimit(send)('http://db.test/rest/v1/quotes');
  const seen = outcome(answer.text());
  await vi.advanceTimersByTimeAsync(20_100);
  expect(seen.is).toBe('AbortError');
});

it('still stops when the caller says so', async () => {
  const caller = new AbortController();
  const seen = outcome(withLimit(silent)('http://db.test/rest/v1/quotes', { signal: caller.signal }));
  caller.abort();
  await vi.advanceTimersByTimeAsync(0);
  expect(seen.is).toBe('AbortError');
});
