import { describe, expect, it } from 'vitest';

import { useUnsentWriting } from '../../../../base/frontend/lib/unsent-writing';
import { inboxWriting } from './writing';

describe('inboxWriting', () => {
  it('keeps the reply and the note of each conversation apart, with a key of its own for its message', () => {
    const unsent = useUnsentWriting(inboxWriting);
    unsent.of('c1').text = 'Hola, Ana';
    unsent.of('c2').note = 'Llamar mañana';
    expect(unsent.of('c1')).toMatchObject({ mode: 'reply', text: 'Hola, Ana', note: '' });
    expect(unsent.of('c2')).toMatchObject({ text: '', note: 'Llamar mañana' });
    expect(unsent.of('c1').key).toBe(unsent.of('c1').key);
    expect(unsent.of('c1').key).not.toBe(unsent.of('c2').key);
  });

  it.each(['text', 'note'] as const)('holds the screen while some conversation has its %s written, never for blanks', (field) => {
    const unsent = useUnsentWriting(inboxWriting);
    unsent.of('c2');
    expect(unsent.held.value).toBe(false);
    unsent.of('c1')[field] = '  \n';
    expect(unsent.held.value).toBe(false);
    unsent.of('c1')[field] = 'Hola';
    expect(unsent.held.value).toBe(true);
    unsent.of('c1')[field] = '';
    expect(unsent.held.value).toBe(false);
  });

  it('discards what is written in every conversation, with its error, and the next message and the next note have a new key', () => {
    const unsent = useUnsentWriting(inboxWriting);
    const first = unsent.of('c1');
    const key = first.key;
    Object.assign(first, { text: 'Hola', sendError: 'No' });
    Object.assign(unsent.of('c2'), { note: 'Llamar', noteError: 'No' });
    const attempt = unsent.of('c2').noteAttempt.key();
    unsent.discard();
    expect(unsent.held.value).toBe(false);
    expect(unsent.of('c1')).toMatchObject({ text: '', sendError: '' });
    expect(unsent.of('c1').key).not.toBe(key);
    expect(unsent.of('c2')).toMatchObject({ note: '', noteError: '' });
    expect(unsent.of('c2').noteAttempt.key()).not.toBe(attempt);
  });

  it('leaves alone what is on its way: its answer says whether it was kept', () => {
    const unsent = useUnsentWriting(inboxWriting);
    Object.assign(unsent.of('c1'), { text: 'Hola', sending: true, note: 'Llamar' });
    Object.assign(unsent.of('c2'), { note: 'Llamar', noting: true, text: 'Hola' });
    const key = unsent.of('c1').key;
    unsent.discard();
    expect(unsent.of('c1')).toMatchObject({ text: 'Hola', note: '', key });
    expect(unsent.of('c2')).toMatchObject({ text: '', note: 'Llamar' });
  });
});
