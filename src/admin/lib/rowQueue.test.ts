import { describe, expect, it, vi } from 'vitest';
import { createRowQueue } from './rowQueue';

describe('createRowQueue', () => {
  it('keeps a failed row and saves it on the next try', async () => {
    const save = vi.fn<(id: string) => Promise<string | null>>()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce('Opslaan lukt niet')
      .mockResolvedValue(null);
    const queue = createRowQueue(save);
    queue.touch('a');
    queue.touch('b');

    expect(await queue.flush()).toBe('Opslaan lukt niet');
    expect(queue.pending()).toEqual(['b']);

    expect(await queue.flush()).toBeNull();
    expect(queue.pending()).toEqual([]);
    expect(save.mock.calls.map(([id]) => id)).toEqual(['a', 'b', 'b']);
  });

  it('treats a save that throws as failed', async () => {
    const queue = createRowQueue(vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(null));
    queue.touch('a');
    expect(await queue.flush()).toBeTruthy();
    expect(await queue.flush()).toBeNull();
  });

  it('writes a row once per round, however often it changed', async () => {
    const save = vi.fn().mockResolvedValue(null);
    const queue = createRowQueue(save);
    queue.touch('a');
    queue.touch('a');
    await queue.flush();
    expect(save).toHaveBeenCalledTimes(1);
  });

  it('never has two writes of one row under way: the older could land last', async () => {
    let finish = (_: null) => {};
    const save = vi.fn<(id: string) => Promise<string | null>>()
      .mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }))
      .mockResolvedValue(null);
    const queue = createRowQueue(save);
    queue.touch('a');
    const first = queue.flush();
    queue.touch('a');
    const second = queue.flush();
    await Promise.resolve();
    expect(save).toHaveBeenCalledTimes(1);

    finish(null);
    await Promise.all([first, second]);
    expect(save).toHaveBeenCalledTimes(2);
    expect(queue.pending()).toEqual([]);
  });

  it('forgets a deleted row, also when its save is failing at that moment', async () => {
    let finish = (_: string) => {};
    const queue = createRowQueue(() => new Promise<string>((resolve) => { finish = resolve; }));
    queue.touch('a');
    const run = queue.flush();
    await Promise.resolve();
    queue.forget('a');
    finish('Rij bestaat niet');
    expect(await run).toBeNull();
    expect(queue.pending()).toEqual([]);
  });
});
