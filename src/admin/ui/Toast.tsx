// One short message at a time, for something that just happened. It never takes
// focus, and waits while you point at it or tab into it.

import {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode,
} from 'react';
import { IconAlert, IconCheck, IconX } from '../components/icons';
import { Floating } from './FloatHost';
import { IconButton } from './IconButton';

interface ToastApi {
  /** Says how it is; nothing happened. Lets a tap through to what is under it. */
  info: (text: string) => void;
  success: (text: string) => void;
  /** Stays until closed: an error is worth reading. */
  error: (text: string) => void;
  undo: (text: string, onUndo: () => void | Promise<void>) => void;
}

interface Message {
  id: number;
  kind: 'info' | 'success' | 'error' | 'undo';
  text: string;
  onUndo?: () => void | Promise<void>;
}

const LIFETIME_MS: Record<Message['kind'], number> = { info: 4000, success: 4000, undo: 8000, error: Infinity };

const ToastContext = createContext<ToastApi | null>(null);

export function useToast(): ToastApi {
  const api = useContext(ToastContext);
  if (!api) throw new Error('useToast must be used within ToastProvider');
  return api;
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<Message | null>(null);
  const nextId = useRef(0);

  const show = useCallback((kind: Message['kind'], text: string, onUndo?: Message['onUndo']) => {
    nextId.current += 1;
    setMessage({ id: nextId.current, kind, text, onUndo });
  }, []);
  const api = useMemo<ToastApi>(() => ({
    info: (text) => show('info', text),
    success: (text) => show('success', text),
    error: (text) => show('error', text),
    undo: (text, onUndo) => show('undo', text, onUndo),
  }), [show]);
  const dismiss = useCallback(() => setMessage(null), []);

  return (
    <ToastContext.Provider value={api}>
      {children}
      <Floating>
        {/* Both regions exist before there is a message, or it is not read out. */}
        <div role="status" className={`order-1 ${message?.kind === 'info' ? 'pointer-events-none' : ''}`}>
          {message && message.kind !== 'error' && <ToastCard key={message.id} message={message} onDismiss={dismiss} />}
        </div>
        <div role="alert" className="order-1">
          {message?.kind === 'error' && <ToastCard key={message.id} message={message} onDismiss={dismiss} />}
        </div>
      </Floating>
    </ToastContext.Provider>
  );
}

function ToastCard({ message, onDismiss }: { message: Message; onDismiss: () => void }) {
  const [paused, setPaused] = useState(false);
  const cameFrom = useRef<HTMLElement | null>(null);
  const lifetime = LIFETIME_MS[message.kind];

  useEffect(() => {
    if (paused || lifetime === Infinity) return;
    const timer = window.setTimeout(onDismiss, lifetime);
    return () => window.clearTimeout(timer);
  }, [paused, lifetime, onDismiss]);

  function finish(e: MouseEvent) {
    onDismiss();
    // Pressed from the keyboard: go back to where it was. After a tap that
    // would only reopen the on-screen keyboard.
    if (e.detail === 0 && cameFrom.current?.isConnected) cameFrom.current.focus({ preventScroll: true });
  }

  return (
    <div
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
      onFocus={(e) => {
        setPaused(true);
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) cameFrom.current = e.relatedTarget as HTMLElement;
      }}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setPaused(false); }}
      className="flex max-w-md items-center gap-1 rounded-field border border-line bg-surface-raised py-0.5 pl-4 pr-1 text-ink shadow-pop"
    >
      {message.kind === 'success' && <IconCheck size={18} className="mr-2 shrink-0 text-ok" />}
      {message.kind === 'error' && <IconAlert size={18} className="mr-2 shrink-0 text-danger" />}
      <p className="min-w-0 break-words py-2 text-body">{message.text}</p>
      {message.onUndo && (
        <button
          type="button"
          onClick={(e) => { finish(e); void message.onUndo?.(); }}
          className="ml-2 min-h-11 shrink-0 rounded-field px-3 text-body font-medium text-gold-light transition-colors duration-fast hover:bg-line"
        >
          Ongedaan maken
        </button>
      )}
      {message.kind === 'info' ? <span className="w-3" /> : (
        <IconButton label="Melding sluiten" icon={IconX} onClick={finish} className="hover:bg-line" />
      )}
    </div>
  );
}
