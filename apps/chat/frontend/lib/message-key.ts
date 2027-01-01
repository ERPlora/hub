// The key a chat message goes with (CHAT-F06, CHAT-F08). A send whose answer was lost may have been kept: the same
// message sent again goes with the same key, so the server keeps it once; another text or other files written since are
// another message, with a key of its own, or the server would answer the earlier one as if it were this.
import type { SupportChatDraft } from './ui-parts';

export interface MessageKey {
  key: string;
  /** What the last send went with that key, while its message is not known to be kept. */
  tried?: SupportChatDraft;
}

const randomKey = (): string => globalThis.crypto.randomUUID();

function sameMessage(one: SupportChatDraft, other: SupportChatDraft): boolean {
  if (one.text !== other.text || one.attachments.length !== other.attachments.length) return false;
  return one.attachments.every((file, at) => {
    const twin = other.attachments[at];
    return file.name === twin.name && file.content_type === twin.content_type && file.data === twin.data;
  });
}

/** The key `draft` goes with now. */
export function keyFor(held: MessageKey, draft: SupportChatDraft, newKey = randomKey): string {
  if (held.tried && !sameMessage(held.tried, draft)) held.key = newKey();
  held.tried = draft;
  return held.key;
}

/** Its message was kept: whatever is written next is another one. */
export function startAnother(held: MessageKey, newKey = randomKey): void {
  held.key = newKey();
  held.tried = undefined;
}
