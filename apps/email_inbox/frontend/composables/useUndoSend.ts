// «Sent» with «Undo» after a draft is sent: the notice stays for the seconds the Hub says are left before the email
// leaves, and at their end the page asks for that send to leave (if the page is closed first, the Hub sends it within a
// minute). «Undo», from the notice or from its conversation, takes it back as a draft. One the Hub cannot let leave is
// a draft again, and a single notice says why. An «Undo» that does not reach the Hub can be tried again while there is
// time; once someone has tried, the page never sends it: the Hub does, unless «Undo» gets through first. It outlives
// the screen that sent it: leaving the conversation does not stop it.
import { type ApiError, type LiveClient, useLiveClient } from '@erplora/ui/sdk';
import { dismissToast, toast, toastError } from '@erplora/ui/shell';

import { useT } from '../../../../base/frontend/lib/translate';
import type { DraftOut, DraftSentOut } from '../../../../frontend/generated/operation-types/email_inbox';

/** The most «Undo» waits: the Hub's own time to take an email back. */
const UNDO_MS = 10_000;

interface Pending {
  client: LiveClient;
  id: string;
  version: number;
  onUndone: (draft: DraftOut) => void;
  endsAt: number;
  /** Its notice's words: «Sent» and «Undo». */
  labels: { sent: string; undo: string };
  done: boolean;
  /** An «Undo» is on its way to the Hub. */
  asking: boolean;
  /** An «Undo» did not reach the Hub: the page leaves the sending to it. */
  tried: boolean;
  timer?: ReturnType<typeof setTimeout>;
  notice?: string;
}

/** The emails on their way with their notice, by draft: «Undo» from their conversation finds them here. */
const pending = new Map<string, Pending>();

/** The Hub did not answer (no connection, or it could not take the request): asking again may work. */
const unanswered = (failure: ApiError) => failure.status === 0 || failure.status >= 500;

function pendingOf(one: Pick<Pending, 'client' | 'id' | 'version' | 'onUndone' | 'endsAt' | 'labels'>): Pending {
  return { ...one, done: false, asking: false, tried: false };
}

/** Its notice, with «Undo», for the time left. */
function offer(one: Pending): void {
  one.notice = toast({
    message: one.labels.sent,
    tone: 'success',
    duration: Math.max(0, one.endsAt - Date.now()),
    action: { label: one.labels.undo, run: () => void takeBack(one) },
  });
}

function settle(one: Pending): void {
  one.done = true;
  clearTimeout(one.timer);
  if (one.notice) dismissToast(one.notice);
  pending.delete(one.id);
}

async function takeBack(one: Pending): Promise<void> {
  if (one.done || one.asking) return;
  one.asking = true;
  if (one.notice) dismissToast(one.notice);
  try {
    const draft = await one.client.api.call('email_inbox.draft.cancel_send', { id: one.id });
    settle(one);
    one.onUndone(draft);
  } catch (failure) {
    one.asking = false;
    toastError((failure as ApiError).message);
    if (unanswered(failure as ApiError) && Date.now() < one.endsAt) {
      one.tried = true;
      offer(one);
    } else settle(one);
  }
}

async function leave(one: Pending): Promise<void> {
  if (one.done || one.asking) return;
  const send = !one.tried;
  settle(one);
  if (!send) return;
  try {
    const out = await one.client.api.call('email_inbox.draft.send_now', { id: one.id, version: one.version });
    if (!out.left && out.reason) toastError(out.reason);
  } catch (failure) {
    toastError((failure as ApiError).message);
  }
}

/** Its end: at once, or as soon as an «Undo» on its way at that moment fails. */
function atTheEnd(one: Pending): void {
  if (one.asking) one.tried = true;
  void leave(one);
}

export function useUndoSend() {
  const client = useLiveClient();
  const t = useT();
  const labels = () => ({ sent: t('email_inbox.drafts.sent'), undo: t('email_inbox.drafts.undo') });

  function undoable(sent: DraftSentOut, onUndone: (draft: DraftOut) => void): void {
    const left = Math.min(UNDO_MS, Math.max(0, sent.seconds_left * 1000));
    const one = pendingOf({ client, id: sent.id, version: sent.version, onUndone, endsAt: Date.now() + left, labels: labels() });
    pending.set(sent.id, one);
    offer(one);
    one.timer = setTimeout(() => atTheEnd(one), left);
  }

  /** «Undo» from its conversation: the same as its notice's, or, with no notice left (a reload), straight to the Hub. */
  async function undo(id: string): Promise<void> {
    const one = pending.get(id) ?? pendingOf({ client, id, version: 0, onUndone: () => undefined, endsAt: 0, labels: labels() });
    await takeBack(one);
  }

  return { undoable, undo };
}
