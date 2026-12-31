import type { SupportChatDraft } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';

import { keyFor, type MessageKey, startAnother } from './message-key';

const PHOTO = { name: 'image.jpg', content_type: 'image/jpeg', data: 'AAAA' };
const draft = (text: string, attachments = [PHOTO]): SupportChatDraft => ({ text, attachments });

/** A box that writes, sends and gets its messages kept, with the keys each send went with. */
function box() {
  let made = 0;
  const newKey = () => `key-${++made}`;
  const held: MessageKey = { key: newKey() };
  const keys: string[] = [];
  return {
    keys,
    send: (written: SupportChatDraft) => keys.push(keyFor(held, written, newKey)),
    kept: () => startAnother(held, newKey),
  };
}

describe('the key of the message being written', () => {
  it('goes with the same message again and again, so a retry is kept once', () => {
    const b = box();
    b.send(draft('We close at 2 pm'));
    b.send(draft('We close at 2 pm'));
    expect(b.keys).toEqual(['key-1', 'key-1']);
  });

  it.each([
    ['another text', draft('And we sell hair products')],
    ['without its file', draft('We close at 2 pm', [])],
    ['another file of the same name', draft('We close at 2 pm', [{ ...PHOTO, data: 'BBBB' }])],
    ['the same file under another name', draft('We close at 2 pm', [{ ...PHOTO, name: 'other.jpg' }])],
    ['the same file as another type', draft('We close at 2 pm', [{ ...PHOTO, content_type: 'image/png' }])],
    ['one more file', draft('We close at 2 pm', [PHOTO, { ...PHOTO, name: 'other.jpg' }])],
  ])('with %s written after a try, is a new one, the same on its own retry', (_, other) => {
    const b = box();
    b.send(draft('We close at 2 pm'));
    b.send(other);
    b.send(other);
    expect(b.keys).toEqual(['key-1', 'key-2', 'key-2']);
  });

  it('once its message was kept, holds nothing of it, its files included', () => {
    const held: MessageKey = { key: 'key-1' };
    keyFor(held, draft('With a photo'));
    startAnother(held);
    expect(held.tried).toBeUndefined();
  });

  it('is a new one once its message was kept, even for the same words', () => {
    const b = box();
    b.send(draft('Thanks'));
    b.kept();
    b.send(draft('Thanks'));
    expect(b.keys).toEqual(['key-1', 'key-2']);
  });
});
