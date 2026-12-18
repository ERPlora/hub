// What a conversation's window follows and does: the conversation, its emails (newest first, 50 at a time) and its
// notes, live; opening it leaves it read, and so does an email arriving while it is open; each change it asks for keeps
// its refusal, which the window says.
import { type ApiError, useCommand, useLive } from '@erplora/ui/sdk';
import { computed, ref, watch } from 'vue';

import { useLiveList } from '../../../../base/frontend/lib/live-list';
import type { AssignIn, LinkCustomerIn, MoveIn, SetStatusIn } from '../operations/conversations';

const PAGE = 50;

/** The changes a window asks for, each with what it takes besides the conversation. */
interface Changes {
  'email_inbox.conversation.move': Omit<MoveIn, 'id' | 'conversation'>;
  'email_inbox.conversation.link_customer': Omit<LinkCustomerIn, 'id' | 'conversation'>;
  'email_inbox.conversation.assign': Omit<AssignIn, 'id' | 'conversation'>;
  'email_inbox.conversation.set_status': Omit<SetStatusIn, 'id' | 'conversation'>;
}

/** The emails of a conversation, 50 at a time from the newest, and its notes. */
function useThread(id: () => string) {
  const pages = ref(1);
  watch(id, () => (pages.value = 1));
  const windows = computed(() => Array.from({ length: pages.value }, (_, i) => ({ limit: PAGE, offset: i * PAGE })));
  const messages = useLiveList('email_inbox.message.list', () => ({ id: id() }), () => windows.value);
  const { data: notes } = useLive('email_inbox.note.list', () => ({ id: id(), limit: 100 }));
  const hasMore = computed(() => (messages.data.value?.total ?? 0) > pages.value * PAGE);
  return { messages, notes, hasMore, earlier: () => (pages.value += 1) };
}

/** The changes of a conversation, each keeping its refusal. */
function useChanges(id: () => string) {
  const commands = {
    'email_inbox.conversation.move': useCommand('email_inbox.conversation.move'),
    'email_inbox.conversation.link_customer': useCommand('email_inbox.conversation.link_customer'),
    'email_inbox.conversation.assign': useCommand('email_inbox.conversation.assign'),
    'email_inbox.conversation.set_status': useCommand('email_inbox.conversation.set_status'),
  };
  const retry = useCommand('email_inbox.message.retry');
  const actionError = ref<ApiError | null>(null);
  watch(id, () => (actionError.value = null));

  async function run(job: () => Promise<unknown>): Promise<boolean> {
    actionError.value = null;
    try {
      await job();
      return true;
    } catch (error) {
      actionError.value = error as ApiError;
      return false;
    }
  }

  function act<Op extends keyof Changes>(op: Op, change: Changes[Op]): Promise<boolean> {
    const command = commands[op] as { run: (input: object) => Promise<unknown> };
    return run(() => command.run({ id: id(), ...change }));
  }

  return {
    act,
    retry: (messageId: string) => run(() => retry.run({ id: messageId })),
    retrying: retry.pending,
    busy: computed(() => Object.values(commands).some((command) => command.pending.value)),
    actionError,
  };
}

export function useConversation(id: () => string) {
  const { data: conversation, error: detailError, status: detailStatus } = useLive('email_inbox.conversation.detail', () => ({ id: id() }));

  const markRead = useCommand('email_inbox.conversation.mark_read');
  watch(
    () => conversation.value?.unread_count,
    (unread) => {
      // A failed read is said by nothing: the next email, or opening it again, reads it.
      if (unread && !markRead.pending.value) markRead.run({ id: id() }).catch(() => undefined);
    },
    { immediate: true },
  );

  return {
    conversation,
    detailError,
    detailStatus,
    noAccess: computed(() => detailError.value?.code === 'email_inbox.no_access'),
    ...useThread(id),
    ...useChanges(id),
  };
}
