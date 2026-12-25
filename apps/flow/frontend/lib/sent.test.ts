// What «Try it» says it would send, in words (WORKBOOK FLOW-F13): each value of a list by its own, a day as it is read.
import { describe, expect, it } from 'vitest';

import type { FieldOut } from '../operations/catalog';
import type { Phrasing } from './phrasing';
import { sentText } from './sent';

const p: Phrasing = { t: (key) => ({ 'flow.choices.allergens.egg': 'Huevo', 'flow.picker.yes': 'Sí' })[key] ?? key, te: (key) => key === 'flow.choices.allergens.egg', locale: 'es', timeZone: 'Europe/Madrid' };
const field = (given: Partial<FieldOut>): FieldOut => ({ name: 'tags', type: 'array', required: false, description: '', choices: [], ...given });
const said = (given: Partial<FieldOut>, value: unknown) => sentText(value, { operation: 'inventory.product.create', field: field(given) }, p);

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
