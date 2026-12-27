// What is written and not sent stays in its own conversation (WHATSAPP_INBOX-F32, F36): moving to another one, or closing
// the panel, neither loses it nor takes it to a customer it was not written for.
import { describe, expect, it } from 'vitest';

import { attemptKeys, lastOfIsAnotherAttempt, lostAnswer } from '../../../../base/frontend/__tests__/attempts';
import { type Control, conversation, setupComposer as setup } from '../__tests__/composer';
import { click, flush, ionValue, settle } from '../__tests__/mount-inbox';

const NOTE_KEY = /^note-[0-9a-f-]{36}$/;
const REFUSED = { error: { code: 'service_unavailable', message: 'The hub did not answer.' } };

async function opened(...how: Parameters<typeof setup>) {
  const s = await setup(...how);
  const go = async (id: string) => {
    await s.wrapper.setProps({ conversation: conversation({ id }) });
    await settle();
  };
  const note = () => s.inDoc('whatsapp-inbox-composer-note') as Control;
  const inNote = () => ionValue(s.inDoc('whatsapp-inbox-composer-mode'), 'note');
  const add = async (text?: string) => {
    if (text !== undefined) await ionValue(note(), text, 'ionInput');
    await click(s.inDoc('whatsapp-inbox-composer-add-note'));
    await flush();
  };
  const noteError = () => s.inDoc('whatsapp-inbox-composer-note-error')?.textContent?.trim();
  const noteKeys = () => attemptKeys(s.sent(), '/api/whatsapp_inbox/notes');
  return { ...s, go, note, inNote, add, noteError, noteKeys };
}

describe('MessageComposer: what is written and not sent', () => {
  it('a reply stays in its conversation, and the other one starts empty', async () => {
    const s = await opened();
    await ionValue(s.text(), 'Sí, a las 10', 'ionInput');
    await s.go('c2');
    expect(s.text().value).toBe('');
    await ionValue(s.text(), 'Mañana cerramos', 'ionInput');
    await s.go('c1');
    expect(s.text().value).toBe('Sí, a las 10');
    s.answer(201, { id: 'm1', status: 'queued' });
    await click(s.send());
    await flush();
    expect(s.sent().map((call) => call.body)).toMatchObject([{ id: 'c1', text: 'Sí, a las 10' }]);
    expect(s.text().value).toBe('');
    await s.go('c2');
    expect(s.text().value).toBe('Mañana cerramos');
  });

  it('a note stays in its conversation, on its tab', async () => {
    const s = await opened();
    await s.go('c2');
    await s.go('c1');
    await s.inNote();
    await ionValue(s.note(), 'Prefiere las tardes', 'ionInput');
    await s.go('c2');
    expect(s.text().value).toBe('');
    await s.go('c1');
    expect(s.note().value).toBe('Prefiere las tardes');
  });

  it('a refused reply keeps its text, its reason and its key until the person is back', async () => {
    const s = await opened();
    s.answer(503, REFUSED);
    await ionValue(s.text(), 'Hola', 'ionInput');
    await click(s.send());
    await flush();
    await s.go('c2');
    expect(s.find('whatsapp-inbox-composer-error').exists()).toBe(false);
    await s.go('c1');
    expect(s.text().value).toBe('Hola');
    expect(s.find('whatsapp-inbox-composer-error').text()).toContain('The hub did not answer.');
    s.answer(201, { id: 'm1', status: 'queued' });
    await click(s.inDoc('whatsapp-inbox-composer-retry'));
    await flush();
    expect(s.key(1)).toBe(s.key(0));
  });

  it.each([
    ['arrives', 201, { id: 'm1', status: 'queued' }, '', false],
    ['is refused', 503, REFUSED, 'Hola', true],
  ] as const)('a reply that %s while another conversation is open is told in its own', async (_, status, body, left, failed) => {
    const s = await opened();
    let answer: (response: Response) => void = () => undefined;
    s.net.onApi(() => new Promise<Response>((resolve) => (answer = resolve)));
    await ionValue(s.text(), 'Hola', 'ionInput');
    await click(s.send());
    await s.go('c2');
    answer(Response.json(body, { status }));
    await settle();
    expect(s.wrapper.emitted('written')).toBeUndefined();
    await s.go('c1');
    expect(s.text()).toMatchObject({ value: left, readonly: false });
    expect(s.find('whatsapp-inbox-composer-error').exists()).toBe(failed);
  });

  it.each([
    ['arrives', 201, { id: 'n1' }, '', false],
    ['is refused', 503, REFUSED, 'Llamar', true],
  ] as const)('a note that %s while another conversation is open is told in its own', async (_, status, body, left, failed) => {
    const s = await opened();
    let answer: (response: Response) => void = () => undefined;
    s.net.onApi(() => new Promise<Response>((resolve) => (answer = resolve)));
    await s.inNote();
    await ionValue(s.note(), 'Llamar', 'ionInput');
    await click(s.inDoc('whatsapp-inbox-composer-add-note'));
    await s.go('c2');
    answer(Response.json(body, { status }));
    await settle();
    await s.go('c1');
    expect(s.note().value).toBe(left);
    expect(s.find('whatsapp-inbox-composer-note-error').exists()).toBe(failed);
  });

  it.each([
    ['en', 'We couldn’t confirm whether the note was added. Adding it again won’t duplicate it.'],
    ['es', 'No hemos podido confirmar si la nota se añadió. Si vuelves a añadirla no se duplicará.'],
  ] as const)('a note whose answer was lost says so and stays; added again is the same attempt, the next note another (%s)', async (locale, said) => {
    const s = await opened({}, locale);
    s.net.onApi(lostAnswer);
    await s.inNote();
    await s.add('Llamar');
    expect(s.noteError()).toBe(said);
    expect(s.note().value).toBe('Llamar');
    expect(s.unsent.held.value).toBe(true);
    s.answer(201, { id: 'n1' });
    await s.add();
    expect(s.note().value).toBe('');
    expect(s.noteError()).toBeUndefined();
    expect(s.unsent.held.value).toBe(false);
    await s.add('Llamar');
    lastOfIsAnotherAttempt(3, s.noteKeys(), NOTE_KEY);
  });

  it('a note whose answer was lost waits in its conversation with its attempt, and the note of another one is another', async () => {
    const s = await opened();
    s.net.onApi(lostAnswer);
    await s.inNote();
    await s.add('Llamar');
    s.answer(201, { id: 'n2' });
    await s.go('c2');
    expect(s.noteError()).toBeUndefined();
    await s.add('Prefiere las tardes');
    await s.go('c1');
    expect(s.note().value).toBe('Llamar');
    expect(s.noteError()).toContain('We couldn’t confirm');
    await s.add();
    const [first, other, again] = s.noteKeys();
    expect(again).toBe(first);
    expect(other).not.toBe(first);
  });

  it('a note changed after its answer was lost says what the Hub made of it, and added once more is another', async () => {
    const s = await opened();
    s.net.onApi(lostAnswer);
    await s.inNote();
    await s.add('Llamar');
    s.answer(409, { error: { code: 'whatsapp_inbox.attempt_key_reused', message: 'It was already added.' } });
    await s.add('Llamar mañana');
    expect(s.noteError()).toBe('It was already added.');
    await s.add();
    lastOfIsAnotherAttempt(3, s.noteKeys(), NOTE_KEY);
  });

  it('closing the conversation leaves what was written where it was', async () => {
    const s = await opened();
    await ionValue(s.text(), 'Sí, a las 10', 'ionInput');
    await s.wrapper.setProps({ conversation: conversation({ status: 'closed' }) });
    await settle();
    expect(s.text().value).toBe('Sí, a las 10');
  });
});
