import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { getDraft, setDraft } from './contactDrafts';
import { mayReload } from './unsavedWork';

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

it('keeps a draft per request until it is saved, and the app does not reload meanwhile', () => {
  setDraft('a', { id: '1', kind: 'call', body: 'Belt terug' });
  setDraft('b', { id: '2', kind: 'note', body: '' });
  expect(getDraft('a')?.body).toBe('Belt terug');
  expect(getDraft('b')?.kind).toBe('note');
  vi.advanceTimersByTime(20_000);
  expect(mayReload()).toBe(false);
  setDraft('a', null);
  expect(getDraft('a')).toBeNull();
  vi.advanceTimersByTime(20_000);
  expect(mayReload()).toBe(true);
});
