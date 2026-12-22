// A beheer screen is not one form. It is a page with several editors on it that
// each write to their own table: a settings block, a table of rows, a template
// per package. This file is the wire between them. Every editor reports what it
// is doing under its own key; the save bar at the bottom of the page shows the
// aggregate and can push every pending write out at once.
//
// Saving happens on its own ~800ms after the last keystroke. The button exists
// for the moment you distrust that, and for the reassurance of a green line
// before you close the laptop.

import {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState,
  type ReactNode,
} from 'react';
import { attach, queueFor, writeWithoutScreen } from './heldWork';
import { REFUSED, type SaveRow } from './rowQueue';

export type SaveStatus = 'idle' | 'dirty' | 'saving' | 'saved' | 'error';

/** A save returns null when it worked, or the message to show when it didn't. */
export type SaveResult = string | null;

interface Entry {
  status: SaveStatus;
  error: string | null;
}

interface Channel {
  setStatus: (key: string, status: SaveStatus, error: string | null) => void;
  setFlush: (key: string, flush: (() => Promise<boolean>) | null) => void;
  release: (key: string) => void;
  entries: Record<string, Entry>;
  flushAll: () => Promise<boolean>;
}

const SaveChannel = createContext<Channel | null>(null);

export function SaveStatusProvider({ children }: { children: ReactNode }) {
  const [entries, setEntries] = useState<Record<string, Entry>>({});
  const flushes = useRef(new Map<string, () => Promise<boolean>>());

  const setStatus = useCallback((key: string, status: SaveStatus, error: string | null) => {
    setEntries((prev) => {
      const current = prev[key];
      if (current && current.status === status && current.error === error) return prev;
      return { ...prev, [key]: { status, error } };
    });
  }, []);

  const setFlush = useCallback((key: string, flush: (() => Promise<boolean>) | null) => {
    if (flush) flushes.current.set(key, flush);
    else flushes.current.delete(key);
  }, []);

  const release = useCallback((key: string) => {
    flushes.current.delete(key);
    setEntries((prev) => {
      if (!(key in prev)) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }, []);

  const flushAll = useCallback(async () => {
    const worked = await Promise.all([...flushes.current.values()].map((run) => run()));
    return worked.every(Boolean);
  }, []);

  const value = useMemo<Channel>(
    () => ({ setStatus, setFlush, release, entries, flushAll }),
    [setStatus, setFlush, release, entries, flushAll],
  );

  return <SaveChannel.Provider value={value}>{children}</SaveChannel.Provider>;
}

/** The worst state on the page wins: one failed write matters more than five
 *  quiet ones. */
function aggregate(entries: Record<string, Entry>): Entry {
  const list = Object.values(entries);
  const failed = list.find((e) => e.status === 'error');
  if (failed) return { status: 'error', error: failed.error };
  if (list.some((e) => e.status === 'saving')) return { status: 'saving', error: null };
  if (list.some((e) => e.status === 'dirty')) return { status: 'dirty', error: null };
  if (list.some((e) => e.status === 'saved')) return { status: 'saved', error: null };
  return { status: 'idle', error: null };
}

export interface PageSaveState {
  status: SaveStatus;
  error: string | null;
  /** True while there is work the page would lose on navigation. */
  unsaved: boolean;
  /** Writes everything that waits. False when something could not be saved. */
  saveNow: () => Promise<boolean>;
}

export function usePageSaveState(): PageSaveState {
  const channel = useContext(SaveChannel);
  const [forced, setForced] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const confirmTimer = useRef<number | null>(null);

  useEffect(() => () => { if (confirmTimer.current) clearTimeout(confirmTimer.current); }, []);

  const live = channel ? aggregate(channel.entries) : { status: 'idle' as SaveStatus, error: null };

  const saveNow = useCallback(async () => {
    if (!channel) return true;
    setForced(true);
    setConfirmed(false);
    const worked = await channel.flushAll();
    setForced(false);
    // Pressing save with nothing pending should still answer you.
    setConfirmed(worked);
    if (confirmTimer.current) clearTimeout(confirmTimer.current);
    confirmTimer.current = window.setTimeout(() => setConfirmed(false), 2500);
    return worked;
  }, [channel]);

  let status = live.status;
  if (forced && status !== 'error') status = 'saving';
  else if (confirmed && status === 'idle') status = 'saved';

  return {
    status,
    error: live.error,
    unsaved: live.status === 'dirty' || live.status === 'saving' || forced,
    saveNow,
  };
}

/** Shared plumbing: keeps a hook's status in sync with the page channel and
 *  hands the channel a way to force this editor's pending write. */
function useChannelReport(key: string) {
  const channel = useContext(SaveChannel);
  const ref = useRef(channel);
  ref.current = channel;

  const report = useCallback((status: SaveStatus, error: string | null = null) => {
    ref.current?.setStatus(key, status, error);
  }, [key]);

  const registerFlush = useCallback((flush: () => Promise<boolean>) => {
    ref.current?.setFlush(key, flush);
  }, [key]);

  useEffect(() => {
    const channelAtMount = ref.current;
    return () => { channelAtMount?.release(key); };
  }, [key]);

  return { report, registerFlush };
}

interface RowSaverOptions<E extends object> {
  /** Unique in the whole app, so it names the record too: `notitie-<id>`. What
   *  could not be saved waits under this key until the editor is back. */
  key: string;
  /** Names the work when it could not be saved: "Niet opgeslagen: <what>". */
  what: string;
  /** Writes these fields of one row. */
  save: SaveRow<E>;
  /** False parks the editor until it is ready: nothing is written yet. */
  enabled?: boolean;
  delay?: number;
}

/**
 * For editable tables. Rows are saved one at a time and only in the fields you
 * changed, so another tab keeps what it changed in the same row. `touch` after
 * every change; the rest is timing.
 */
export function useRowSaver<E extends object>({ key, what, save, enabled = true, delay = 800 }: RowSaverOptions<E>) {
  const { report, registerFlush } = useChannelReport(key);
  const [status, setStatus] = useState<SaveStatus>('idle');
  const [error, setError] = useState<string | null>(null);

  const timer = useRef<number | null>(null);
  const settle = useRef<number | null>(null);
  const latest = useRef({ what, save });
  latest.current = { what, save };
  const mounted = useRef(true);
  const queue = useMemo(() => queueFor<E>(key), [key]);

  const announce = useCallback((next: SaveStatus, message: string | null = null) => {
    // The fade of an earlier 'saved' must not wipe out what happened since,
    // a failed write above all.
    if (settle.current) { clearTimeout(settle.current); settle.current = null; }
    if (!mounted.current) return;
    setStatus(next);
    setError(message);
    report(next, message);
  }, [report]);

  const flush = useCallback(async (): Promise<boolean> => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    if (!queue.busy()) return true;

    announce('saving');
    const failure = await queue.flush();
    if (failure && failure !== REFUSED) { announce('error', failure); return false; }
    // Typing carried on during the write; its own timer is already running.
    if (queue.pending().length > 0) { announce('dirty'); return !failure; }
    if (failure) { announce('idle'); return false; }

    announce('saved');
    if (mounted.current) settle.current = window.setTimeout(() => announce('idle'), 2500);
    return true;
  }, [announce, queue]);

  const schedule = useCallback(() => {
    announce('dirty');
    if (timer.current) clearTimeout(timer.current);
    timer.current = window.setTimeout(() => { void flush(); }, delay);
  }, [announce, delay, flush]);

  /** After a change that takes work away. */
  const settleDown = useCallback((waited: boolean) => {
    if (waited && !queue.busy()) announce('idle');
  }, [announce, queue]);

  const touch = useCallback((id: string, edit: Partial<E>) => {
    const waited = queue.pending().length > 0;
    queue.touch(id, edit);
    if (!mounted.current) writeWithoutScreen(key);
    else if (queue.pending().length > 0) schedule();
    else settleDown(waited);
  }, [key, queue, schedule, settleDown]);

  /** A row that no longer exists must not be written back after deletion. */
  const forget = useCallback((id: string) => {
    const waited = queue.pending().length > 0;
    queue.forget(id);
    settleDown(waited);
  }, [queue, settleDown]);

  useEffect(() => { registerFlush(flush); }, [registerFlush, flush]);

  useEffect(() => {
    mounted.current = true;
    if (!enabled) return () => { mounted.current = false; };
    const leave = attach<E>(key, () => latest.current.what, (id, edit) => latest.current.save(id, edit));
    // Left over from an earlier visit; the fields show it again.
    if (queue.busy()) schedule();
    return () => {
      mounted.current = false;
      if (timer.current) clearTimeout(timer.current);
      if (settle.current) clearTimeout(settle.current);
      leave();
    };
  }, [key, enabled, queue, schedule]);

  return { status, error, touch, forget, edits: queue.edits, saveNow: flush };
}

/** Rows as they were just read, with the edits on top that are not stored yet.
 *  Use it in every load of rows that a useRowSaver edits. */
export function withEdits<T extends { id: string }>(key: string, rows: T[]): T[] {
  const { edits } = queueFor<T>(key);
  return rows.map((row) => ({ ...row, ...edits(row.id) }));
}

const ONLY = 'value';

/** What an autosaved value was when it could not be saved, or undefined. Start
 *  the field with it. */
export function unsavedValue<T>(key: string): T | undefined {
  return queueFor<{ value: T }>(key).edits(ONLY).value;
}

interface AutosaveOptions<T> extends Omit<RowSaverOptions<{ value: T }>, 'save'> {
  value: T;
  save: (value: T) => Promise<SaveResult>;
}

/**
 * Watches one value and writes it back on its own. Comparison is by JSON, which
 * is exact enough for the shapes here and cheap.
 */
export function useAutosave<T>({ value, save, ...options }: AutosaveOptions<T>) {
  const serialized = JSON.stringify(value);
  /** The last value this looked at. */
  const seen = useRef(serialized);
  /** What is stored. Null while a write runs and after one that failed: then
   *  nobody knows, so every value counts as a change. */
  const stored = useRef<string | null>(null);
  const first = useRef(true);
  if (first.current) {
    first.current = false;
    if (unsavedValue(options.key) === undefined) stored.current = serialized;
  }

  const { touch, forget, saveNow, status, error } = useRowSaver<{ value: T }>({
    ...options,
    save: async (_id, edit) => {
      stored.current = null;
      const message = await save(edit.value as T);
      if (!message) stored.current = JSON.stringify(edit.value);
      return message;
    },
  });

  const latest = useRef(value);
  latest.current = value;
  const { enabled = true } = options;
  useEffect(() => {
    if (!enabled || serialized === seen.current) return;
    seen.current = serialized;
    // Typed and taken back before it was written: nothing left to save.
    if (serialized === stored.current) forget(ONLY);
    else touch(ONLY, { value: latest.current });
  }, [serialized, enabled, touch, forget]);

  /** Call after loading fresh data so the new values do not read as edits. */
  const reset = useCallback((next: T) => {
    seen.current = JSON.stringify(next);
    stored.current = unsavedValue(options.key) === undefined ? seen.current : null;
  }, [options.key]);

  /** Writes this value, also when the screen is gone. */
  const write = useCallback((next: T) => touch(ONLY, { value: next }), [touch]);

  return { status, error, saveNow, reset, write };
}
