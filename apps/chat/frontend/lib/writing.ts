// What a conversation of the team holds written and not sent (CHAT-F08): the text and the files in the box, and the key
// of its message, which a retry of the same message keeps so the server keeps it once. The screens that show conversations keep one per
// conversation (`useUnsentWriting`), so it outlives the window.
import type { SupportChatWriting } from '@erplora/ui/components';

import type { WritingShape } from '../../../../base/frontend/lib/unsent-writing';
import type { MessageKey } from '../../../../base/frontend/lib/message-key';

export type ChatWriting = SupportChatWriting & MessageKey;

const blank = (): ChatWriting => ({ text: '', files: [], sending: false, key: globalThis.crypto.randomUUID() });

export const chatWriting: WritingShape<ChatWriting> = {
  blank,
  written: (each) => each.text.trim() !== '' || each.files.length > 0,
  discard: (each) => {
    if (!each.sending) Object.assign(each, blank());
  },
};
