import { describe, expect, it } from 'vitest';

import { chatWriting } from './writing';

const pdf = () => new File(['x'], 'carta.pdf', { type: 'application/pdf' });

describe('chatWriting', () => {
  it('starts blank, each with a key of its own for its message', () => {
    const [one, other] = [chatWriting.blank(), chatWriting.blank()];
    expect(one).toMatchObject({ text: '', files: [], sending: false });
    expect(one.key).not.toBe(other.key);
  });

  it.each([
    ['a text', true, { text: 'Hola' }],
    ['a file', true, { files: [pdf()] }],
    ['only blanks', false, { text: '  \n' }],
  ])('with %s, leaving would lose something: %s', (_, lost, over) => {
    expect(chatWriting.written({ ...chatWriting.blank(), ...over })).toBe(lost);
  });

  it('discarded, the text and the files go and the next message has a new key; what is on its way stays', () => {
    const written = { ...chatWriting.blank(), text: 'Hola', files: [pdf()] };
    const key = written.key;
    chatWriting.discard(written);
    expect(written).toMatchObject({ text: '', files: [], sending: false });
    expect(written.key).not.toBe(key);
    const going = { ...chatWriting.blank(), text: 'Ya va', sending: true };
    const kept = { ...going };
    chatWriting.discard(going);
    expect(going).toEqual(kept);
  });
});
