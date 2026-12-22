import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { mayReload, setUnsavedWork } from './unsavedWork';

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

it('waits a while after the last unsaved work', () => {
  setUnsavedWork(true);
  expect(mayReload()).toBe(false);
  setUnsavedWork(false);
  expect(mayReload()).toBe(false);
  vi.advanceTimersByTime(16_000);
  expect(mayReload()).toBe(true);
});

it('keeps a form safe when a field beside it is saved', () => {
  setUnsavedWork(true, 'form');
  setUnsavedWork(true);
  setUnsavedWork(false);
  vi.advanceTimersByTime(16_000);
  expect(mayReload()).toBe(false);
  setUnsavedWork(false, 'form');
});
