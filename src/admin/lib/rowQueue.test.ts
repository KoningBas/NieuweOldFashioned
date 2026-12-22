import { describe, expect, it, vi } from 'vitest';
import { createRowQueue, REFUSED, type SaveRow } from './rowQueue';

interface Line { name?: string; count?: number }
const queueOf = (save: SaveRow<Line>) => createRowQueue<Line>(save);
const saver = () => vi.fn<SaveRow<Line>>().mockResolvedValue(null);

describe('createRowQueue', () => {
  it('keeps a failed row and saves it on the next try', async () => {
    const save = saver().mockResolvedValueOnce(null).mockResolvedValueOnce('Opslaan lukt niet');
    const queue = queueOf(save);
    queue.touch('a', { count: 1 });
    queue.touch('b', { count: 2 });

    expect(await queue.flush()).toBe('Opslaan lukt niet');
    expect(queue.pending()).toEqual(['b']);

    expect(await queue.flush()).toBeNull();
    expect(queue.pending()).toEqual([]);
    expect(save.mock.calls).toEqual([['a', { count: 1 }], ['b', { count: 2 }], ['b', { count: 2 }]]);
  });

  it('writes only the fields that changed, once per round', async () => {
    const save = saver();
    const queue = queueOf(save);
    queue.touch('a', { name: 'IJ' });
    queue.touch('a', { name: 'IJs' });
    await queue.flush();
    expect(save.mock.calls).toEqual([['a', { name: 'IJs' }]]);
  });

  it('never puts a failed older value over a newer one', async () => {
    let finish = (_: string) => {};
    const save = saver().mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
    const queue = queueOf(save);
    queue.touch('a', { name: 'oud', count: 1 });
    const first = queue.flush();
    queue.touch('a', { name: 'nieuw' });
    expect(queue.edits('a')).toEqual({ name: 'nieuw', count: 1 });
    finish('Geen antwoord');
    await first;
    await queue.flush();
    expect(save.mock.lastCall).toEqual(['a', { name: 'nieuw', count: 1 }]);
  });

  it('drops a field that no longer holds anything usable', async () => {
    const save = saver();
    const queue = queueOf(save);
    queue.touch('a', { count: 5 });
    queue.touch('a', { count: undefined });
    expect(queue.pending()).toEqual([]);
    await queue.flush();
    expect(save).not.toHaveBeenCalled();
  });

  it('lets go of an edit that is refused, and does not call it saved', async () => {
    const queue = queueOf(saver().mockResolvedValueOnce(REFUSED));
    queue.touch('a', { count: 1 });
    queue.touch('b', { count: 2 });
    expect(await queue.flush()).toBe(REFUSED);
    expect(queue.pending()).toEqual([]);
  });

  it('treats a save that throws as failed', async () => {
    const queue = queueOf(saver().mockRejectedValueOnce(new Error('offline')));
    queue.touch('a', { count: 1 });
    expect(await queue.flush()).toBeTruthy();
    expect(await queue.flush()).toBeNull();
  });

  it('never has two writes of one row under way: the older could land last', async () => {
    let finish = (_: null) => {};
    const save = saver().mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
    const queue = queueOf(save);
    queue.touch('a', { count: 1 });
    const first = queue.flush();
    queue.touch('a', { count: 2 });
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
    const queue = queueOf(() => new Promise<string>((resolve) => { finish = resolve; }));
    queue.touch('a', { count: 1 });
    const run = queue.flush();
    await Promise.resolve();
    queue.forget('a');
    finish('Rij bestaat niet');
    expect(await run).toBeNull();
    expect(queue.pending()).toEqual([]);
  });
});
