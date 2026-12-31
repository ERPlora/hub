// The key a message being written goes with, for any screen that sends one (a reply in Chat or in the WhatsApp inbox, a
// WhatsApp template). A send whose answer was lost may have been kept: the same message sent again goes with the same
// key, so the server keeps it once; another message written since goes with a key of its own, or the server would
// answer the earlier one as if it were this. No import, so the chat page's light bundle can take it too.

export interface MessageKey {
  key: string;
  /** What the last send went with that key, while its message is not known to be kept. */
  tried?: string;
}

const randomKey = (): string => globalThis.crypto.randomUUID();

/** The key `message` goes with now: what the send carries, its text, files, template and values alike. */
export function keyFor(held: MessageKey, message: unknown, newKey = randomKey): string {
  const content = JSON.stringify(message);
  if (held.tried !== undefined && held.tried !== content) held.key = newKey();
  held.tried = content;
  return held.key;
}

/** Its message was kept: whatever is written next is another one. */
export function startAnother(held: MessageKey, newKey = randomKey): void {
  held.key = newKey();
  held.tried = undefined;
}
