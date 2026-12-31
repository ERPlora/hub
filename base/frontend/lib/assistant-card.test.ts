import { cardLine, fieldLines } from '@erplora/ui/components';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { writeCard } from './assistant-card';
import type { CardWords } from './assistant-card-words';

const WORDS: CardWords = { operation: 'reservation.create', risk: 'normal', t: (key) => key, fields: {}, answer: {}, zone: 'Europe/Madrid', money: undefined, read: async () => undefined };
const ASKED = { operation: 'reservation.create', app: 'reservation', app_name: 'Reservas' };

/** What the card says below its action and its app, line by line. */
async function said(input: Record<string, unknown>, summary = 'Mesa para Marta'): Promise<string[]> {
  const card = await writeCard({ ...ASKED, input }, summary, WORDS);
  return cardLine(card, { locale: document.documentElement.lang, t: (key) => key }).split('\n');
}

beforeEach(() => void (document.documentElement.lang = 'es'));
afterEach(() => void (document.documentElement.lang = ''));

describe('the card of a write', () => {
  it('says the sentence first and, below, each datum that is sent with its own name when its operation has no words', async () => {
    expect(await said({ guest_phone: '600123456', date: '2026-12-31', time: '21:00', party_size: 4 }, 'Reserva para Marta Ruiz, 4 personas')).toEqual([
      'Reserva para Marta Ruiz, 4 personas',
      '',
      'Guest phone: 600123456',
      'Date: 31 dic 2026',
      'Time: 21:00',
      'Party size: 4',
    ]);
  });

  it('writes days and hours in the language of the person', async () => {
    document.documentElement.lang = 'en';
    const lines = await said({ date: '2026-12-31', time: '21:00:00', starts_at: '2026-12-31T20:00:00Z' });
    expect(lines.slice(2).map((line) => line.replace(/\s/g, ' '))).toEqual(['Date: Dec 31, 2026', 'Time: 9:00 PM', 'Starts at: Dec 31, 2026, 9:00 PM']);
  });

  it('writes a moment on the clock of the business, and one with no zone as it is written', async () => {
    expect((await said({ a: '2026-07-01T20:00:00Z', b: '2026-07-01T20:00:00+02:00', c: '2026-07-01T20:00', d: '2027-01-02 09:00' })).slice(2)).toEqual([
      'A: 1 jul 2026, 22:00',
      'B: 1 jul 2026, 20:00',
      'C: 1 jul 2026, 20:00',
      'D: 2 ene 2027, 9:00',
    ]);
  });

  it('writes a yes or no, a list by its items, an object by its data and nothing as a dash', async () => {
    const lines = [{ product_id: 'p1', gift: true }, { product_id: 'p2', gift: false }];
    expect((await said({ active: true, tags: ['a', 'b'], address: { city: 'Madrid', since: '2026-12-31' }, lines, note: null, ids: [], text: '' })).slice(2)).toEqual([
      'Active: Sí',
      'Tags: a, b',
      'Address: City: Madrid · Since: 31 dic 2026',
      'Lines: Product id: p1 · Gift: Sí, Product id: p2 · Gift: No',
      'Note: —',
      'Ids: —',
      'Text: —',
    ]);
  });

  it('leaves as it is what only looks like a date, an hour or an amount', async () => {
    expect((await said({ code: '2026-12', ref: '21:00-22:00', price: 1250, qty: '2.500' })).slice(2)).toEqual(['Code: 2026-12', 'Ref: 21:00-22:00', 'Price: 1250', 'Qty: 2.500']);
  });

  it('keeps the sentence in one line, so it cannot pass for what is sent', async () => {
    expect(await said({ phone: '600' }, ' Mesa\nPhone: 700 ')).toEqual(['Mesa Phone: 700', '', 'Phone: 600']);
  });

  it('is the sentence alone when nothing is sent', async () => {
    expect(await said({})).toEqual(['Mesa para Marta']);
  });
});

describe('the card of a dangerous write', () => {
  const dangerous = (input: Record<string, unknown>) => writeCard({ ...ASKED, input }, 'Borrar la tarta', { ...WORDS, risk: 'high' });

  it('asks to type the word, with its sentence and each datum in a line of its own', async () => {
    const card = await dangerous({ id: 'p1', force: true });
    expect(card).toMatchObject({ risk: 'high', confirm_word: 'base.assistant.card.confirmWord', count: null });
    expect(fieldLines(card.fields, { locale: 'es', t: (key) => key })).toEqual(['base.assistant.card.summary: Borrar la tarta', 'Id: p1', 'Force: Sí']);
  });

  it('over records one by one asks to type how many', async () => {
    expect(await dangerous({ ids: ['a', 'b', 'c'] })).toMatchObject({ risk: 'high', confirm_word: '3', count: 3 });
  });

  it('is only of a dangerous one: any other asks to type nothing, though it has records', async () => {
    expect(await writeCard({ ...ASKED, input: { ids: ['a'] } }, 'Avisar', WORDS)).toMatchObject({ risk: 'normal', confirm_word: '', count: null });
  });
});
