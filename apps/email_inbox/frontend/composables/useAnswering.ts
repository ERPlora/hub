// How a reply answers: to whom the email it answers asks, or to everyone it went to; and which email of the thread.
// Each change is asked of the Hub at once, which works out whom the reply goes to, also for whoever may not see the
// addresses.
import { ref } from 'vue';

import type { SaveAsk } from './draftState';

export type Answering = 'reply' | 'replyAll';

export function useAnswering(request: (ask: SaveAsk) => Promise<boolean>) {
  const toAll = ref(false);
  /** Answer as ``mode`` says: the email it answers, or ``messageId``, another of the thread. */
  async function answer(mode: Answering, messageId?: string): Promise<void> {
    const all = mode === 'replyAll';
    if (all === toAll.value && !messageId) return;
    toAll.value = all;
    const which: SaveAsk = messageId ? { answers_id: messageId, to: null } : {};
    await request({ ...which, ...(all ? { reply_all: true, cc: null } : { cc: [] }) });
  }
  return { toAll, answer };
}
