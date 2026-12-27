import { describe, expect, it } from 'vitest';

import { useUnsentWriting } from '../../../../base/frontend/lib/unsent-writing';
import { chatWriting } from './writing';

const pdf = () => new File(['x'], 'carta.pdf', { type: 'application/pdf' });

describe('chatWriting', () => {
  it('starts blank, with a key of its own for the message, the same each time it is asked for', () => {
    const unsent = useUnsentWriting(chatWriting);
    expect(unsent.of('c1')).toMatchObject({ text: '', files: [], sending: false });
    expect(unsent.of('c1').key).toBe(unsent.of('c1').key);
    expect(unsent.of('c1').key).not.toBe(unsent.of('c2').key);
  });

  it.each([
    ['a text', { text: 'Hola' }],
    ['a file', { files: [pdf()] }],
  ])('holds the screen with %s, never with blanks', (_, written) => {
    const unsent = useUnsentWriting(chatWriting);
    unsent.of('c1').text = '  \n';
    expect(unsent.held.value).toBe(false);
    Object.assign(unsent.of('c1'), written);
    expect(unsent.held.value).toBe(true);
  });

  it('discards the text and the files, and the next message has a new key; what is on its way is left alone', () => {
    const unsent = useUnsentWriting(chatWriting);
    const key = unsent.of('c1').key;
    Object.assign(unsent.of('c1'), { text: 'Hola', files: [pdf()] });
    Object.assign(unsent.of('c2'), { text: 'Ya va', sending: true });
    const going = unsent.of('c2').key;
    unsent.discard();
    expect(unsent.of('c1')).toMatchObject({ text: '', files: [] });
    expect(unsent.of('c1').key).not.toBe(key);
    expect(unsent.of('c2')).toMatchObject({ text: 'Ya va', key: going });
  });
});
