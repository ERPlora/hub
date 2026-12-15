// A conversation as the team sees it, the same in the conversations' screen and in any other window that shows it: the
// conversation and its newest messages followed live, the earlier ones read back, read for the whole team while it is
// on screen (also when a message arrives meanwhile), answered with a key of its own per answer (the same on a retry, so
// the server keeps it once), and closed or reopened. Nothing is sent while the team has no answer left.
import {
  type SupportChatDraft,
  type SupportChatThread,
  withEarlier,
  withNewest,
  withSent,
} from '@erplora/ui/components';
import { useCommand, useLive, useLiveClient } from '@erplora/ui/sdk';
import { computed, onScopeDispose, shallowRef, watch } from 'vue';

import type { ConversationStatus, MessageOut } from '../operations';

type Thread = SupportChatThread<MessageOut>;

/** What the live read says when the conversation is no more (its customer's data erased). */
const GONE = 'chat.conversation_not_found';

function useThread(conversationId: string) {
  const { api } = useLiveClient();
  const newest = useLive('chat.message.list', { conversation_id: conversationId });
  const thread = shallowRef<Thread>({ messages: [], hasMore: false });
  const earlier = shallowRef<'idle' | 'loading' | 'failed'>('idle');

  watch(newest.data, (page) => {
    if (page) thread.value = withNewest(thread.value, page);
  });

  async function loadEarlier(): Promise<void> {
    const first = thread.value.messages[0]?.id;
    if (!first) return;
    earlier.value = 'loading';
    try {
      const page = await api.call('chat.message.list', { conversation_id: conversationId, before: first });
      thread.value = withEarlier(thread.value, page, first);
      earlier.value = 'idle';
    } catch {
      earlier.value = 'failed';
    }
  }

  return {
    thread,
    loading: computed(() => newest.status.value === 'loading' || earlier.value === 'loading'),
    failed: computed(() => newest.status.value === 'error' || earlier.value === 'failed'),
    loadEarlier,
    retry: () => (earlier.value === 'failed' ? loadEarlier() : newest.refresh()),
    kept: (message: MessageOut) => (thread.value = withSent(thread.value, message)),
  };
}

/** Reads the conversation while it is on screen and has something unread; a refusal leaves it unread, and the bell
 *  goes on saying so until the next look. */
function useReadWhileShown(conversationId: string, unread: () => boolean): void {
  const read = useCommand('chat.conversation.read');
  function markRead(): void {
    if (!unread() || read.pending.value || document.visibilityState === 'hidden') return;
    read.run({ conversation_id: conversationId }).catch(() => undefined);
  }
  watch(unread, markRead);
  document.addEventListener('visibilitychange', markRead);
  onScopeDispose(() => document.removeEventListener('visibilitychange', markRead));
}

export function useTeamConversation(conversationId: string, newKey: () => string = () => globalThis.crypto.randomUUID()) {
  const { api } = useLiveClient();
  const live = useLive('chat.conversation.get', { conversation_id: conversationId });
  const conversation = computed(() => live.data.value);
  const { thread, loading, failed, loadEarlier, retry, kept } = useThread(conversationId);
  const status = useCommand('chat.conversation.set_status');
  let clientKey = newKey();

  useReadWhileShown(conversationId, () => !!conversation.value?.unread);

  /** Sends an answer; `false` when the team has none left until the customer writes again. */
  async function send(draft: SupportChatDraft): Promise<boolean> {
    if (conversation.value?.replies_left === 0) return false;
    const message = await api.call('chat.message.send', { conversation_id: conversationId, ...draft, client_key: clientKey });
    clientKey = newKey();
    kept(message);
    return true;
  }

  async function setStatus(next: ConversationStatus): Promise<void> {
    await status.run({ conversation_id: conversationId, status: next }).catch(() => undefined);
  }

  return {
    conversation,
    thread,
    loading,
    failed,
    /** Why the conversation is no more, in the server's words; '' while it is. */
    gone: computed(() => (live.error.value?.code === GONE ? live.error.value.message : '')),
    send,
    loadEarlier,
    retry,
    setStatus,
    statusPending: status.pending,
    statusError: status.error,
  };
}
