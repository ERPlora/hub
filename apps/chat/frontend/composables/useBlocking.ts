// Blocking the visitor of a conversation from it, and unblocking them: blocking asks first, saying what it does;
// unblocking undoes it at once. The conversation says it is blocked by its own live read; this only asks.
import { useConfirm } from '@erplora/ui/components';
import { type ApiError, useCommand } from '@erplora/ui/sdk';
import { computed, shallowRef } from 'vue';

import { useT } from '../../../../base/frontend/lib/translate';

export function useBlocking(conversationId: string) {
  const t = useT();
  const { confirm } = useConfirm();
  const blocking = useCommand('chat.conversation.block');
  const unblocking = useCommand('chat.conversation.unblock');
  /** Why the last block or unblock was refused, in the server's words; `null` once one goes through. */
  const error = shallowRef<ApiError | null>(null);

  async function run(command: typeof blocking | typeof unblocking): Promise<void> {
    error.value = null;
    await command.run({ conversation_id: conversationId }).catch(() => (error.value = command.error.value));
  }

  async function block(): Promise<void> {
    const yes = await confirm({
      title: t('chat.team.blockTitle'),
      message: t('chat.team.blockMessage'),
      tone: 'danger',
      confirmLabel: t('chat.team.block'),
    });
    if (yes) await run(blocking);
  }

  return {
    block,
    unblock: () => run(unblocking),
    pending: computed(() => blocking.pending.value || unblocking.pending.value),
    error,
  };
}
