import { beforeEach, expect, it, vi } from 'vitest';
import { attach, dropLost, getLost, queueFor, retryLost, startSession, writeWithoutScreen } from './heldWork';
import { REFUSED, type SaveRow } from './rowQueue';

interface Note { text: string }
const KEY = 'notitie-1';
const saver = () => vi.fn<SaveRow<Note>>().mockResolvedValue(null);
const queue = () => queueFor<Note>(KEY);
const open = (save: SaveRow<Note>, key = KEY, what = 'notitie bij Lars') => attach<Note>(key, () => what, save);
const settled = () => new Promise((resolve) => { setTimeout(resolve, 0); });

let user = 0;
beforeEach(() => { user += 1; startSession(`user-${user}`); });

it('tries once more on leaving, and says nothing when that works', async () => {
  const save = saver();
  const leave = open(save);
  queue().touch('a', { text: 'x' });
  leave();
  await settled();
  expect(save).toHaveBeenCalledTimes(1);
  expect(getLost().what).toEqual([]);
});

it('keeps what could not be saved, and saves it after all', async () => {
  const save = saver().mockResolvedValueOnce('stuk');
  const leave = open(save);
  queue().touch('a', { text: 'x' });
  leave();
  await settled();
  expect(getLost()).toEqual({ what: ['notitie bij Lars'], busy: false });

  expect(await retryLost()).toBe(true);
  expect(save.mock.lastCall).toEqual(['a', { text: 'x' }]);
  expect(getLost().what).toEqual([]);
});

it('stays when the retry fails too, and goes when it is dismissed', async () => {
  const save = saver().mockResolvedValue('stuk');
  const leave = open(save);
  queue().touch('a', { text: 'x' });
  leave();
  await settled();
  expect(await retryLost()).toBe(false);
  expect(getLost().what).toHaveLength(1);
  dropLost();
  expect(getLost().what).toEqual([]);
  expect(queue().pending()).toEqual([]);
});

it('drops what is refused on a retry, without saying that it is stored', async () => {
  const save = saver().mockResolvedValueOnce('stuk').mockResolvedValueOnce(REFUSED);
  const leave = open(save);
  queue().touch('a', { text: 'x' });
  leave();
  await settled();
  expect(await retryLost()).toBe(false);
  expect(getLost().what).toEqual([]);
  expect(queue().pending()).toEqual([]);
});

it('hands the value back to its screen, where a newer one replaces it', async () => {
  const failing = saver().mockResolvedValue('stuk');
  open(failing)();
  const leave = open(failing);
  queue().touch('a', { text: 'oud' });
  leave();
  await settled();

  const save = saver();
  const leaveAgain = open(save);
  expect(getLost().what).toEqual([]);
  expect(queue().edits('a')).toEqual({ text: 'oud' });
  queue().touch('a', { text: 'nieuw' });
  await queue().flush();
  expect(save.mock.calls).toEqual([['a', { text: 'nieuw' }]]);
  leaveAgain();
});

it('names everything that waits', async () => {
  for (const [key, what] of [['a', 'instellingen'], ['b', 'openingstijden']]) {
    const leave = open(saver().mockResolvedValue('stuk'), key, what);
    queueFor<Note>(key).touch('x', { text: 'x' });
    leave();
  }
  await settled();
  expect(getLost().what).toEqual(['instellingen', 'openingstijden']);
});

it('writes a change made after its screen was left', async () => {
  const save = saver();
  open(save)();
  queue().touch('a', { text: 'x' });
  writeWithoutScreen(KEY);
  await settled();
  expect(save).toHaveBeenCalledTimes(1);
});

it('keeps it for the same user and not for the next', async () => {
  startSession('ik');
  const leave = open(saver().mockResolvedValue('stuk'));
  queue().touch('a', { text: 'x' });
  leave();
  await settled();
  startSession('ik');
  expect(getLost().what).toHaveLength(1);
  startSession('ander');
  expect(getLost().what).toEqual([]);
});
