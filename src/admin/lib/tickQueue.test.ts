import { describe, expect, it, vi } from 'vitest';
import { createTickQueue } from './tickQueue';

/** Writes that wait until the test answers them. */
function setup() {
  const calls: { id: string; checked: boolean; answer: (ok: boolean) => void }[] = [];
  const onFail = vi.fn();
  const tick = createTickQueue((id, checked) => new Promise((answer) => { calls.push({ id, checked, answer }); }), onFail);
  return { calls, onFail, tick };
}

describe('createTickQueue', () => {
  it('writes a tap once', async () => {
    const { calls, onFail, tick } = setup();
    const done = tick('a', true, false);
    calls[0].answer(true);
    await done;
    expect(calls.map((c) => c.checked)).toEqual([true]);
    expect(onFail).not.toHaveBeenCalled();
  });

  it('writes the last tap after the one under way', async () => {
    const { calls, tick } = setup();
    const done = tick('a', true, false);
    void tick('a', false, true);
    expect(calls).toHaveLength(1);
    calls[0].answer(true);
    await vi.waitFor(() => expect(calls).toHaveLength(2));
    calls[1].answer(true);
    await done;
    expect(calls.map((c) => c.checked)).toEqual([true, false]);
  });

  it('goes back to what is stored when a write fails', async () => {
    const { calls, onFail, tick } = setup();
    const done = tick('a', true, false);
    calls[0].answer(false);
    await done;
    expect(onFail).toHaveBeenCalledWith('a', false);
  });

  it('goes back to the last write that worked', async () => {
    const { calls, onFail, tick } = setup();
    const done = tick('a', true, false);
    void tick('a', false, true);
    calls[0].answer(true);
    await vi.waitFor(() => expect(calls).toHaveLength(2));
    calls[1].answer(false);
    await done;
    expect(onFail).toHaveBeenCalledWith('a', true);
  });

  it('does not let one line wait for another', () => {
    const { calls, tick } = setup();
    void tick('a', true, false);
    void tick('b', true, false);
    expect(calls.map((c) => c.id)).toEqual(['a', 'b']);
  });
});
