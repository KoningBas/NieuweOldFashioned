import { describe, expect, it } from 'vitest';
import { createLoader, unwrap } from './useLoad';

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (cause: unknown) => void;
  const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

describe('createLoader', () => {
  it('goes from loading to data', async () => {
    const loader = createLoader<string>();
    expect(loader.get()).toEqual({ data: null, error: null, loading: true });
    await loader.run(async () => 'klaar');
    expect(loader.get()).toEqual({ data: 'klaar', error: null, loading: false });
  });

  it('ignores an answer that a newer load has overtaken', async () => {
    const loader = createLoader<string>();
    const slow = deferred<string>();
    const fast = deferred<string>();
    const first = loader.run(() => slow.promise);
    const second = loader.run(() => fast.promise);
    fast.resolve('nieuw');
    await second;
    slow.resolve('oud');
    await first;
    expect(loader.get().data).toBe('nieuw');
  });

  it('ignores a late failure of an overtaken load', async () => {
    const loader = createLoader<string>();
    const slow = deferred<string>();
    const first = loader.run(() => slow.promise);
    await loader.run(async () => 'nieuw');
    slow.reject(new Error('te laat'));
    await first;
    expect(loader.get()).toEqual({ data: 'nieuw', error: null, loading: false });
  });

  it('reports a failure without pretending there is no data', async () => {
    const loader = createLoader<string[]>();
    await loader.run(async () => { throw new Error('weg'); });
    expect(loader.get().data).toBeNull();
    expect(loader.get().error?.message).toBe('weg');
    expect(loader.get().loading).toBe(false);
  });

  it('recovers on retry and keeps the error visible until then', async () => {
    const loader = createLoader<string>();
    await loader.run(async () => { throw new Error('weg'); });
    const retry = deferred<string>();
    const running = loader.run(() => retry.promise);
    expect(loader.get()).toMatchObject({ loading: true, error: { message: 'weg' } });
    retry.resolve('terug');
    await running;
    expect(loader.get()).toEqual({ data: 'terug', error: null, loading: false });
  });

  it('keeps old data when a reload fails, and drops it on reset', async () => {
    const loader = createLoader<string>();
    await loader.run(async () => 'eerst');
    await loader.run(async () => { throw new Error('weg'); });
    expect(loader.get()).toMatchObject({ data: 'eerst', error: { message: 'weg' } });
    const next = loader.run(async () => 'ander', { reset: true });
    expect(loader.get()).toEqual({ data: null, error: null, loading: true });
    await next;
    expect(loader.get().data).toBe('ander');
  });

  it('lets a local change win from a reload that was already running', async () => {
    const loader = createLoader<number>();
    await loader.run(async () => 1);
    const slow = deferred<number>();
    const reload = loader.run(() => slow.promise);
    loader.setData((n) => n + 1);
    slow.resolve(1);
    await reload;
    expect(loader.get()).toEqual({ data: 2, error: null, loading: false });
  });

  it('does not let an updater cancel the first load', async () => {
    const loader = createLoader<number>();
    const first = deferred<number>();
    const running = loader.run(() => first.promise);
    loader.setData((n) => n + 1);
    first.resolve(5);
    await running;
    expect(loader.get().data).toBe(5);
  });
});

describe('unwrap', () => {
  it('returns the data of a Supabase answer', () => {
    expect(unwrap({ data: [1], error: null })).toEqual([1]);
    expect(unwrap({ data: null, error: null })).toBeNull();
  });

  it('throws when Supabase returned an error', () => {
    expect(() => unwrap({ data: null, error: { message: 'permission denied' } })).toThrow('permission denied');
  });
});
