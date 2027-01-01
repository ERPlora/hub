// A conversation as the team sees it, the same in the conversations' screen and in any other window that shows it: the
// conversation and its newest messages followed live, the earlier ones read back, read for the whole team while it is
// on screen (also when a message arrives meanwhile), answered with the key of what is written (its own per answer, the
// same on a retry of the same answer, also after the window was closed and opened again, so the server keeps it once),
// and closed or reopened.
import {
  type SupportChatDraft,
  type SupportChatThread,
  withEarlier,
  withNewest,
  withSent,
} from '@erplora/ui/components';
import { useCommand, useLive, useLiveClient } from '@erplora/ui/sdk';
import { computed, onScopeDispose, type Ref, shallowRef, watch } from 'vue';

import { useReadWhileOpen } from '../../../../base/frontend/lib/read-while-open';
import { keyFor, type MessageKey, startAnother } from '../../../../base/frontend/lib/message-key';
import type { ConversationOut, MessageOut } from '../../../../frontend/generated/operation-types/chat';
import { readFailed } from '../../../../base/frontend/lib/live-read';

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
    loading: computed(() => newest.pending.value || earlier.value === 'loading'),
    failed: computed(() => readFailed(newest.status.value, newest.error.value, newest.data.value !== undefined) || earlier.value === 'failed'),
    loadEarlier,
    retry: () => (earlier.value === 'failed' ? loadEarlier() : newest.refresh()),
    kept: (message: MessageOut) => (thread.value = withSent(thread.value, message)),
  };
}

/** Reads the conversation while it is on screen and has something unread; a refusal leaves it unread, and the bell
 *  goes on saying so until the next look. */
function useReadWhileShown(conversation: Readonly<Ref<ConversationOut | undefined>>): void {
  const read = useCommand('chat.conversation.read');
  const markRead = useReadWhileOpen(conversation, {
    unread: (row) => row.unread,
    read: (row) => read.run({ conversation_id: row.id }),
    onScreen: () => document.visibilityState !== 'hidden',
  });
  document.addEventListener('visibilitychange', markRead);
  onScopeDispose(() => document.removeEventListener('visibilitychange', markRead));
}

export function useTeamConversation(conversationId: string, writing: MessageKey) {
  const { api } = useLiveClient();
  const live = useLive('chat.conversation.get', { conversation_id: conversationId });
  const conversation = computed(() => live.data.value);
  const { thread, loading, failed, loadEarlier, retry, kept } = useThread(conversationId);
  const status = useCommand('chat.conversation.set_status');

  useReadWhileShown(conversation);

  async function send(draft: SupportChatDraft): Promise<void> {
    const message = await api.call('chat.message.send', {
      conversation_id: conversationId,
      ...draft,
      client_key: keyFor(writing, draft),
    });
    startAnother(writing);
    kept(message);
  }

  async function setStatus(next: ConversationOut['status']): Promise<void> {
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
