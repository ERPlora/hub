import { describe, expect, it } from 'vitest';

import { keyFor, type MessageKey, startAnother } from './message-key';

const PHOTO = { name: 'image.jpg', content_type: 'image/jpeg', data: 'AAAA' };
const reply = (text: string, attachments = [PHOTO]) => ({ text, attachments });
const REMINDER = { name: 'reminder', language: 'es', variables: ['Ana', 'Friday'], header_sample: 'file-1' };

/** A box that writes, sends and gets its messages kept, with the keys each send went with. */
function box() {
  let made = 0;
  const newKey = () => `key-${++made}`;
  const held: MessageKey = { key: newKey() };
  const keys: string[] = [];
  return {
    keys,
    send: (written: unknown) => keys.push(keyFor(held, written, newKey)),
    kept: () => startAnother(held, newKey),
  };
}

describe('the key of the message being written', () => {
  it.each([
    ['a reply with its files', reply('We close at 2 pm')],
    ['a template with its values', REMINDER],
  ])('goes with the same message again and again, so a retry is kept once: %s', (_, message) => {
    const b = box();
    b.send(message);
    b.send(structuredClone(message));
    expect(b.keys).toEqual(['key-1', 'key-1']);
  });

  it.each([
    ['another text', reply('We close at 2 pm'), reply('And we sell hair products')],
    ['without its file', reply('We close at 2 pm'), reply('We close at 2 pm', [])],
    ['another file of the same name', reply('We close at 2 pm'), reply('We close at 2 pm', [{ ...PHOTO, data: 'BBBB' }])],
    ['the same file under another name', reply('We close at 2 pm'), reply('We close at 2 pm', [{ ...PHOTO, name: 'other.jpg' }])],
    ['the same file as another type', reply('We close at 2 pm'), reply('We close at 2 pm', [{ ...PHOTO, content_type: 'image/png' }])],
    ['one more file', reply('We close at 2 pm'), reply('We close at 2 pm', [PHOTO, { ...PHOTO, name: 'other.jpg' }])],
    ['another value of its template', REMINDER, { ...REMINDER, variables: ['Ana', 'Saturday'] }],
    ['one value less', REMINDER, { ...REMINDER, variables: ['Ana'] }],
    ['another header file', REMINDER, { ...REMINDER, header_sample: 'file-2' }],
    ['another template', REMINDER, { ...REMINDER, name: 'offer' }],
  ])('with %s written after a try, is a new one, the same on its own retry', (_, tried, other) => {
    const b = box();
    b.send(tried);
    b.send(other);
    b.send(other);
    expect(b.keys).toEqual(['key-1', 'key-2', 'key-2']);
  });

  it('once its message was kept, holds nothing of it, its files included', () => {
    const held: MessageKey = { key: 'key-1' };
    keyFor(held, reply('With a photo'));
    startAnother(held);
    expect(held.tried).toBeUndefined();
  });

  it('is a new one once its message was kept, even for the same words', () => {
    const b = box();
    b.send(reply('Thanks'));
    b.kept();
    b.send(reply('Thanks'));
    expect(b.keys).toEqual(['key-1', 'key-2']);
  });
});
