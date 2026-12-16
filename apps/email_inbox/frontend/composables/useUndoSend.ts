// «Sent» with «Undo» after a draft is sent: the notice stays for the seconds the Hub says are left before the email
// leaves, and at their end the page asks for it to leave (if the page is closed first, the Hub sends it within a
// minute). «Undo», from the notice or from its conversation, takes it back as a draft. One the Hub cannot let leave is
// a draft again, and a single notice says why. It outlives the screen that sent it: leaving the conversation does not
// stop it.
import { type ApiError, type LiveClient, useLiveClient } from '@erplora/ui/sdk';
import { dismissToast, toast, toastError } from '@erplora/ui/shell';

import { useT } from '../../../../base/frontend/lib/translate';
import type { DraftOut, DraftSentOut } from '../operations/drafts';

/** The most «Undo» waits: the Hub's own time to take an email back. */
const UNDO_MS = 10_000;

interface Pending {
  client: LiveClient;
  id: string;
  onUndone: (draft: DraftOut) => void;
  done: boolean;
  timer?: ReturnType<typeof setTimeout>;
  notice?: string;
}

/** The emails on their way with their notice, by draft: «Undo» from their conversation finds them here. */
const pending = new Map<string, Pending>();

function settle(one: Pending): void {
  one.done = true;
  clearTimeout(one.timer);
  if (one.notice) dismissToast(one.notice);
  pending.delete(one.id);
}

async function takeBack(one: Pending): Promise<void> {
  if (one.done) return;
  settle(one);
  try {
    one.onUndone(await one.client.api.call('email_inbox.draft.cancel_send', { id: one.id }));
  } catch (failure) {
    toastError((failure as ApiError).message);
  }
}

async function leave(one: Pending): Promise<void> {
  if (one.done) return;
  settle(one);
  try {
    const out = await one.client.api.call('email_inbox.draft.send_now', { id: one.id });
    if (!out.left) toastError(out.reason);
  } catch (failure) {
    toastError((failure as ApiError).message);
  }
}

export function useUndoSend() {
  const client = useLiveClient();
  const t = useT();

  function undoable(sent: DraftSentOut, onUndone: (draft: DraftOut) => void): void {
    const one: Pending = { client, id: sent.id, onUndone, done: false };
    const left = Math.min(UNDO_MS, Math.max(0, sent.seconds_left * 1000));
    pending.set(sent.id, one);
    one.notice = toast({
      message: t('email_inbox.drafts.sent'),
      tone: 'success',
      duration: left,
      action: { label: t('email_inbox.drafts.undo'), run: () => void takeBack(one) },
    });
    one.timer = setTimeout(() => void leave(one), left);
  }

  /** «Undo» from its conversation: the same as its notice's, or, with no notice left (a reload), straight to the Hub. */
  async function undo(id: string): Promise<void> {
    const one = pending.get(id) ?? { client, id, onUndone: () => undefined, done: false };
    await takeBack(one);
  }

  return { undoable, undo };
}
