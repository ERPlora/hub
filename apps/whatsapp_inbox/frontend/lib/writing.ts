// What a conversation of the WhatsApp inbox holds written and not sent (WHATSAPP_INBOX-F32, F36): the reply, with the key
// of its message, and the internal note, each with why it was refused and whether it is on its way. The inbox keeps one
// per conversation while the person is in it (`useUnsentScreen`).
import { attemptAt } from '../../../../base/frontend/lib/attempt';
import type { MessageKey } from '../../../../base/frontend/lib/message-key';
import type { UnsentWriting as Unsent, WritingShape } from '../../../../base/frontend/lib/unsent-writing';

function blankReply(): { text: string; sendError: string } & MessageKey {
  return {
    text: '',
    sendError: '',
    /** The key of the message being written: a failed send may still have reached the Hub, so the same message sent
     *  again goes with the same one and is never sent twice; another one written since goes with a key of its own. */
    key: crypto.randomUUID(),
    tried: undefined,
  };
}

/** The note's attempt waits with it: added again after an answer lost on its way, it is not added twice. */
const blankNote = () => ({ note: '', noteError: '', noteAttempt: attemptAt('note') });

const blank = () => ({ mode: 'reply', ...blankReply(), sending: false, ...blankNote(), noting: false });

export type Writing = ReturnType<typeof blank>;

/** The reply starts again: a new message, with a key of its own. */
export function emptyReply(writing: Writing): void {
  Object.assign(writing, blankReply());
}

export function emptyNote(writing: Writing): void {
  Object.assign(writing, blankNote());
}

export const inboxWriting: WritingShape<Writing> = {
  blank,
  written: (each) => each.text.trim() !== '' || each.note.trim() !== '',
  discard: (each) => {
    if (!each.sending) emptyReply(each);
    if (!each.noting) emptyNote(each);
  },
};

export type UnsentWriting = Unsent<Writing>;
