// «Sent» with «Undo» after a draft is sent: the notice stays for the seconds left before the email leaves, and at their
// end the page asks for it to leave (if the page is closed first, the Hub sends it within a minute). «Undo» before that
// takes it back as a draft; one refused as it leaves comes back as a draft with the reason. It outlives the screen that
// sent it: leaving the conversation does not stop it.
import { type ApiError, type LiveClient, useLiveClient } from '@erplora/ui/sdk';
import { dismissToast, toast, toastError } from '@erplora/ui/shell';

import { useT } from '../../../../base/frontend/lib/translate';
import type { DraftOut, DraftSentOut } from '../operations/drafts';

/** The most «Undo» waits: the Hub's own time to take an email back. */
const UNDO_MS = 10_000;

interface Pending {
  client: LiveClient;
  sent: DraftSentOut;
  onUndone: (draft: DraftOut) => void;
  done: boolean;
  timer?: ReturnType<typeof setTimeout>;
  notice?: string;
}

async function takeBack(pending: Pending): Promise<void> {
  if (pending.done) return;
  pending.done = true;
  clearTimeout(pending.timer);
  try {
    pending.onUndone(await pending.client.api.call('email_inbox.draft.cancel_send', { id: pending.sent.id }));
  } catch (failure) {
    toastError((failure as ApiError).message);
  }
}

async function leave(pending: Pending): Promise<void> {
  if (pending.done) return;
  pending.done = true;
  if (pending.notice) dismissToast(pending.notice);
  try {
    await pending.client.api.call('email_inbox.draft.send_now', { id: pending.sent.id });
  } catch (failure) {
    toastError((failure as ApiError).message);
    pending.done = false;
    await takeBack(pending);
  }
}

export function useUndoSend() {
  const client = useLiveClient();
  const t = useT();
  return (sent: DraftSentOut, onUndone: (draft: DraftOut) => void): void => {
    const pending: Pending = { client, sent, onUndone, done: false };
    const left = Math.min(UNDO_MS, Math.max(0, Date.parse(sent.send_at) - Date.now()));
    pending.notice = toast({
      message: t('email_inbox.drafts.sent'),
      tone: 'success',
      duration: left,
      action: { label: t('email_inbox.drafts.undo'), run: () => void takeBack(pending) },
    });
    pending.timer = setTimeout(() => void leave(pending), left);
  };
}
