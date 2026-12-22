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
import { useToast } from '../ui/Toast';
import { createRowQueue } from './rowQueue';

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
    setConfirmed(true);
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

/** For a write that only fails after its screen is gone: nothing else is left to
 *  say so. */
function useLostWork() {
  const toast = useToast();
  const latest = useRef(toast);
  latest.current = toast;
  return useCallback((message: SaveResult) => {
    if (message) latest.current.error(`${message} Je laatste wijziging is niet bewaard.`);
  }, []);
}

/** After a failed write nobody knows what is stored. No JSON equals this, so any
 *  value counts as a change, also the one from before the edit. */
const UNKNOWN = '';

interface AutosaveOptions<T> {
  /** Unique within the page. Two editors sharing a key overwrite each other. */
  key: string;
  value: T;
  save: (value: T) => Promise<SaveResult>;
  /** False parks the editor: no scheduling, no status. Read-only documents. */
  enabled?: boolean;
  delay?: number;
}

/**
 * Watches one value and writes it back on its own. Comparison is by JSON, which
 * is exact enough for the shapes here (settings rows, form state) and cheap.
 */
export function useAutosave<T>({ key, value, save, enabled = true, delay = 800 }: AutosaveOptions<T>) {
  const { report, registerFlush } = useChannelReport(key);
  const reportLost = useLostWork();
  const [status, setStatus] = useState<SaveStatus>('idle');
  const [error, setError] = useState<string | null>(null);

  const serialized = JSON.stringify(value);
  const baseline = useRef(serialized);
  const latest = useRef({ value, save });
  latest.current = { value, save };

  const timer = useRef<number | null>(null);
  const settle = useRef<number | null>(null);
  const inFlight = useRef<Promise<void> | null>(null);
  const mounted = useRef(true);

  const announce = useCallback((next: SaveStatus, message: string | null = null) => {
    // The fade of an earlier 'saved' must not wipe out what happened since,
    // a failed write above all.
    if (settle.current) { clearTimeout(settle.current); settle.current = null; }
    if (!mounted.current) return;
    setStatus(next);
    setError(message);
    report(next, message);
  }, [report]);

  const run = useCallback(async (): Promise<boolean> => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    if (inFlight.current) await inFlight.current;

    const snapshot = JSON.stringify(latest.current.value);
    if (snapshot === baseline.current) return true;

    announce('saving');
    let worked = false;
    const pending = (async () => {
      const message = await latest.current.save(latest.current.value);
      if (message) { baseline.current = UNKNOWN; announce('error', message); return; }
      worked = true;
      baseline.current = snapshot;
      announce('saved');
      settle.current = window.setTimeout(() => announce('idle'), 2500);
    })();

    inFlight.current = pending;
    await pending;
    inFlight.current = null;

    // Typing carried on during the write; go round again for the remainder.
    if (mounted.current && JSON.stringify(latest.current.value) !== (worked ? baseline.current : snapshot)) {
      timer.current = window.setTimeout(() => { void run(); }, delay);
    }
    return worked;
  }, [announce, delay]);

  const waiting = useRef(false);
  waiting.current = status === 'dirty';
  useEffect(() => {
    if (!enabled) return;
    if (serialized === baseline.current) {
      // Typed and taken back before it was written: nothing left to save.
      if (waiting.current) announce('idle');
      return;
    }
    announce('dirty');
    if (timer.current) clearTimeout(timer.current);
    timer.current = window.setTimeout(() => { void run(); }, delay);
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [serialized, enabled, delay, run, announce]);

  useEffect(() => { registerFlush(run); }, [registerFlush, run]);

  useEffect(() => { mounted.current = true; }, []);
  useEffect(() => () => {
    mounted.current = false;
    if (timer.current) clearTimeout(timer.current);
    if (settle.current) clearTimeout(settle.current);
    // Closing a panel mid-edit should not throw the edit away. A write that is
    // still under way goes first, or it could land last.
    void (async () => {
      await inFlight.current;
      if (JSON.stringify(latest.current.value) !== baseline.current) {
        reportLost(await latest.current.save(latest.current.value));
      }
    })();
  }, [reportLost]);

  /** Call after loading fresh data so the new values do not read as edits. */
  const reset = useCallback((next: T) => {
    baseline.current = JSON.stringify(next);
  }, []);

  return { status, error, saveNow: run, reset };
}

interface RowSaverOptions {
  key: string;
  /** Writes one row by id. Reads the row from current state itself. */
  save: (id: string) => Promise<SaveResult>;
  delay?: number;
}

/**
 * For editable tables. Rows are saved one at a time, so a table of forty lines
 * does not round-trip forty rows because you fixed one typo. `touch` after
 * every change; the rest is timing.
 */
export function useRowSaver({ key, save, delay = 800 }: RowSaverOptions) {
  const { report, registerFlush } = useChannelReport(key);
  const reportLost = useLostWork();
  const [status, setStatus] = useState<SaveStatus>('idle');
  const [error, setError] = useState<string | null>(null);

  const timer = useRef<number | null>(null);
  const settle = useRef<number | null>(null);
  const saveRef = useRef(save);
  saveRef.current = save;
  const mounted = useRef(true);
  const queue = useMemo(() => createRowQueue((id) => saveRef.current(id)), []);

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
    // Nothing waits, but a round may still be under way.
    if (queue.pending().length === 0) return (await queue.flush()) === null;

    announce('saving');
    const failure = await queue.flush();
    if (failure) { announce('error', failure); return false; }
    // Typing carried on during the write; its own timer is already running.
    if (queue.pending().length > 0) { announce('dirty'); return true; }

    announce('saved');
    settle.current = window.setTimeout(() => announce('idle'), 2500);
    return true;
  }, [announce, queue]);

  const touch = useCallback((id: string) => {
    queue.touch(id);
    announce('dirty');
    if (timer.current) clearTimeout(timer.current);
    timer.current = window.setTimeout(() => { void flush(); }, delay);
  }, [announce, delay, flush, queue]);

  /** A row that no longer exists must not be written back after deletion. */
  const forget = useCallback((id: string) => {
    const waited = queue.pending().length > 0;
    queue.forget(id);
    if (waited && queue.pending().length === 0) announce('idle');
  }, [announce, queue]);

  useEffect(() => { registerFlush(flush); }, [registerFlush, flush]);

  useEffect(() => { mounted.current = true; }, []);
  useEffect(() => () => {
    mounted.current = false;
    if (timer.current) clearTimeout(timer.current);
    if (settle.current) clearTimeout(settle.current);
    void queue.flush().then(reportLost);
  }, [queue, reportLost]);

  return { status, error, touch, forget, saveNow: flush };
}
