// The draft as the Hub keeps it, under what the composer edits: a reply's, followed live with whom a reply goes to; a
// new email's, read once by its id. And the clock that tells whether somebody else is still typing.
import { type ApiError, useLive, useLiveClient } from '@erplora/ui/sdk';
import { onBeforeUnmount, type Ref, ref, shallowRef, watch } from 'vue';

import type { DraftOut, Recipient } from '../operations/drafts';
import type { DraftTarget } from './draftState';

/** The draft as the Hub has it: the conversation's (live), or a new email's, read once. */
export function useKeptDraft(target: DraftTarget) {
  const replyTo = shallowRef<Recipient[]>([]);
  /** Whom a reply goes to is not shown to whoever may not see the customers' addresses. */
  const replyHidden = ref(false);
  const server = shallowRef<DraftOut | null>(null);
  const loadError = ref('');
  /** What the Hub keeps is known: before that, nothing is written over a draft kept elsewhere. */
  const ready = ref(false);
  if ('conversationId' in target) {
    const live = useLive('email_inbox.draft.for_conversation', { conversation_id: target.conversationId });
    watch(live.data, (now) => {
      if (!now) return;
      replyHidden.value = now.reply_to === null;
      replyTo.value = now.reply_to ?? [];
      server.value = now.draft;
      ready.value = true;
    });
    return { replyTo, replyHidden, server, loadError, ready, reload: async () => undefined };
  }
  const client = useLiveClient();
  const draftId = target.draftId;
  async function reload(): Promise<void> {
    try {
      if (draftId) server.value = await client.api.call('email_inbox.draft.get', { id: draftId });
      loadError.value = '';
    } catch (error) {
      loadError.value = (error as ApiError).message;
      // Gone (sent or thrown away): there is no draft to show any more.
      if ((error as ApiError).status === 404) server.value = null;
    } finally {
      ready.value = true;
    }
  }
  void reload();
  return { replyTo, replyHidden, server, loadError, ready, reload };
}

/** A clock for «is typing», moving every 15 seconds while the page is open. */
export function useMinuteClock(): Ref<number> {
  const now = ref(Date.now());
  const ticking = setInterval(() => (now.value = Date.now()), 15_000);
  onBeforeUnmount(() => clearInterval(ticking));
  return now;
}

export type KeptDraft = ReturnType<typeof useKeptDraft>;
