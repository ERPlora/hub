// What «Try it» says it would send, in words (WORKBOOK FLOW-F13): each value of a list by its own, a day as it is read.
import { describe, expect, it } from 'vitest';

import { catalogNames, internalCodesIn } from '../__tests__/internal-codes';
import type { FieldOut } from '../../../../frontend/generated/operation-types/flow';
import type { Phrasing } from './phrasing';
import { sentText } from './sent';
import { fieldOf } from '../__tests__/catalog';

const p: Phrasing = { t: (key) => ({ 'flow.choices.allergens.egg': 'Huevo', 'flow.picker.yes': 'Sí' })[key] ?? key, te: (key) => key === 'flow.choices.allergens.egg', locale: 'es', timeZone: 'Europe/Madrid' };
type Given = Partial<Parameters<typeof fieldOf>[0]>;
const field = (given: Given): FieldOut => fieldOf({ name: 'tags', type: 'array', ...given });
const said = (given: Given, value: unknown) => sentText(value, { operation: 'inventory.product.create', field: field(given) }, p);

describe('sentText', () => {
  it('says each value of a list, a record by its name and one of a closed list by its words', () => {
    expect(said({ item: { type: 'string', choices: [] } }, ['urgente', 'fiscal'])).toBe('urgente, fiscal');
    expect(said({ item: { type: 'object', choices: [], words: 'service', by_id: 'service_id' } }, [{ service: 'Corte' }])).toBe('Corte');
    expect(said({ name: 'allergens', item: { type: 'choice', choices: ['egg'] } }, ['egg'])).toBe('Huevo');
  });

  it('says a day, a time and an instant as they are read', () => {
    expect(said({ type: 'date' }, '2027-01-15')).toBe('15 ene 2027');
    expect(said({ type: 'time' }, '09:30')).toBe('9:30');
    expect(said({ type: 'date-time' }, '2027-01-15T08:30:00.000Z')).toBe('15 ene 2027, 9:30');
  });

  it('says a yes and a figure in the language, and what it does not know as it is', () => {
    expect(said({ type: 'boolean' }, true)).toBe('Sí');
    expect(said({ type: 'number' }, 2.5)).toBe('2,5');
    expect(sentText('hola', { operation: '' }, p)).toBe('hola');
  });
});

// hub#3340: «Try it» showed a datum with parts inside (a WhatsApp template, the lines of a sale) as code.
describe('sentText: a datum with parts', () => {
  const words: Record<string, string> = { 'flow.picker.yes': 'Sí', 'flow.picker.no': 'No', 'flow.fields.start_time': 'Hora de inicio', 'flow.fields.end_time': 'Hora de fin', 'flow.fields.quantity': 'Cantidad' };
  const es: Phrasing = { ...p, t: (key) => words[key] ?? key, te: (key) => key in words };
  const rows = { item: { type: 'object', choices: [] } };

  it('says each part by the word of its datum and its value in words, and leaves out what is empty', () => {
    const intervals = [{ start_time: '09:00', end_time: '14:00' }, { start_time: '16:00', end_time: '20:00' }];
    expect(sentText(intervals, { operation: 'schedule.week.set_day', field: field({ name: 'intervals', ...rows }) }, es)).toBe('Hora de inicio: 09:00 · Hora de fin: 14:00; Hora de inicio: 16:00 · Hora de fin: 20:00');
    expect(sentText({ quantity: 2.5, price: null, gift: true, note: '' }, { operation: 'sale.sale.complete' }, es)).toBe('Cantidad: 2,5 · Gift: Sí');
  });

  // Whatever a step would send, «Try it» says it in words: a check over every kind of value and of datum.
  it('never writes a value as code, whatever it holds', () => {
    const leaves: unknown[] = [true, false, 0, 2.5, '9.750', 'Ana', '', null];
    // The reference of a record says nothing to a person: alone, «Try it» leaves it out before saying anything.
    const record = '01a2a748-e608-71f1-99bb-e3872f12a695';
    const parts = (depth: number): unknown[] =>
      depth === 0 ? leaves : [...leaves, ...parts(depth - 1).flatMap((one) => [[one, one], { active: one, inner_list: [one, record], customer_id: record }])];
    const fields: (FieldOut | undefined)[] = [
      undefined,
      field({ type: 'string' }),
      field({ type: 'object' }),
      field({ type: 'array' }),
      field(rows),
      field({ item: { type: 'string', choices: [] } }),
      field({ item: { type: 'object', choices: [], words: 'service', by_id: 'service_id' } }),
      field({ type: 'choice', choices: ['high'] }),
      field({ type: 'date' }),
    ];
    const names = catalogNames({ actions: [], events: [] });
    const coded = fields.flatMap((one) => parts(2).map((value) => sentText(value, { operation: 'sale.sale.complete', field: one }, es))).filter((text) => internalCodesIn(text, names).length > 0 || text.includes('null'));
    expect(coded).toEqual([]);
  });
});
