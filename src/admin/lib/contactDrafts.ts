// What was typed in the contact box of a request and not saved yet. Kept while
// the app is open, so looking something up elsewhere does not cost the text.

import type { ActivityKind } from '../../shared/types/db';
import { onNewUser } from './heldWork';
import { setUnsavedWork } from './unsavedWork';

export type ContactKind = Exclude<ActivityKind, 'system'>;

export interface ContactDraft {
  /** Becomes the id of the entry, so saving twice still makes one. */
  id: string;
  kind: ContactKind;
  body: string;
}

const drafts = new Map<string, ContactDraft>();

export const getDraft = (requestId: string): ContactDraft | null => drafts.get(requestId) ?? null;

export function setDraft(requestId: string, draft: ContactDraft | null) {
  if (draft) drafts.set(requestId, draft); else drafts.delete(requestId);
  setUnsavedWork(Boolean(draft?.body.trim()), `contact-${requestId}`);
}

onNewUser(() => { [...drafts.keys()].forEach((id) => setDraft(id, null)); });
