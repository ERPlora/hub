// How a reply answers: what the Hub is asked when the person picks Reply or Reply all, or answers another email of the
// thread. It is asked each time the person picks one, and the Hub works out whom the reply goes to, also for whoever
// may not see the addresses.
import type { SaveAsk } from '../composables/draftState';

export type Answering = 'reply' | 'replyAll';

/** What a save asks to answer as ``mode`` says: the email it answers, or ``messageId``, another of the thread. */
export function askFor(mode: Answering, messageId?: string): SaveAsk {
  const which: SaveAsk = messageId ? { answers_id: messageId, to: null } : {};
  return { ...which, ...(mode === 'replyAll' ? { reply_all: true, cc: null } : { reply_all: false, cc: [] }) };
}
