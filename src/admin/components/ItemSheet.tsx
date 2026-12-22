// Editing one item in a sheet that saves on command. Handles what every such
// form needs: one save at a time, a failed save that keeps the input, and a
// question before changes are thrown away.

import { useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useUnsavedForm } from '../lib/useUnsavedForm';
import { Button } from '../ui/Button';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { Sheet } from '../ui/Sheet';

interface Props {
  open: boolean;
  title: string;
  dirty: boolean;
  /** "invalid": the fields already say what is wrong. The owner closes the
   *  sheet after "saved". */
  onSave: () => Promise<'saved' | 'failed' | 'invalid'>;
  onClose: () => void;
  /** For the question about unsaved changes: "dit pakket". */
  what: string;
  children: ReactNode;
}

export function ItemSheet({ open, title, dirty, onSave, onClose, what, children }: Props) {
  const formId = useId();
  const form = useRef<HTMLFormElement>(null);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const [discarding, setDiscarding] = useState(false);
  useUnsavedForm(open && dirty);

  function close() {
    setDiscarding(false);
    setFailed(false);
    onClose();
  }

  function mayClose() {
    if (saving) return false;
    if (dirty) setDiscarding(true);
    return !dirty;
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setFailed(false);
    const outcome = await onSave();
    setSaving(false);
    setFailed(outcome === 'failed');
    if (outcome === 'invalid') {
      requestAnimationFrame(() => form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
    }
  }

  return (
    <>
      <Sheet
        open={open}
        title={title}
        tall
        onClose={close}
        onRequestClose={mayClose}
        footer={(
          <>
            <p role="alert" className="w-full text-body text-danger empty:hidden">
              {failed && 'Opslaan lukt niet. Je wijzigingen staan er nog.'}
            </p>
            <Button onClick={() => { if (mayClose()) close(); }} disabled={saving}>Annuleren</Button>
            <Button variant="primary" type="submit" form={formId} busy={saving}>{failed ? 'Opnieuw proberen' : 'Opslaan'}</Button>
          </>
        )}
      >
        <form ref={form} id={formId} noValidate onSubmit={(e) => void submit(e)} className="flex flex-col gap-8 pb-2">
          {children}
        </form>
      </Sheet>
      <ConfirmDialog
        open={discarding}
        title="Wijzigingen weggooien?"
        confirmLabel="Weggooien"
        cancelLabel="Verder bewerken"
        onConfirm={close}
        onCancel={() => setDiscarding(false)}
      >
        Je hebt {what} aangepast en nog niet opgeslagen.
      </ConfirmDialog>
    </>
  );
}

/** A titled group of fields inside the sheet. */
export function FieldGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-3 text-title">{title}</legend>
      <div className="flex flex-col gap-4">{children}</div>
    </fieldset>
  );
}
