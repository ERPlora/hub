// A reading always fits in the limit: first the rows go (saying how many there are), then the words of the screen, then
// the options and long values shown, and only last the controls, saying the reading is incomplete.
import { describe, expect, it } from 'vitest';

import type { NumberedField, ScreenReading } from './reading';
import { fitted, MAX_READING } from './size';

const screen = (extra: Partial<ScreenReading>): ScreenReading => ({ route: '/bookings', title: 'Bookings', buttons: [], ...extra });
const rows = (count: number, size: number) => Array.from({ length: count }, (_, i) => ({ n: i + 1, text: `${i} ${'r'.repeat(size)}` }));
const field = (n: number, extra: Partial<NumberedField> = {}): NumberedField => ({ n, label: `Field ${n}`, kind: 'text', value: '', ...extra });
const length = (reading: ScreenReading) => JSON.stringify(reading).length;

describe('fitted', () => {
  it('leaves a reading within the limit as it is', () => {
    const reading = screen({ rows: rows(3, 10), text: 'Friday' });
    expect(fitted(reading)).toEqual(reading);
  });

  it('drops the last rows first and says how many there are, keeping the words of the screen', () => {
    const reading = fitted(screen({ rows: rows(25, 700), text: 'Two bookings today' }));
    expect(length(reading)).toBeLessThanOrEqual(MAX_READING);
    expect([reading.rows?.[0].n, reading.rows_total, reading.text]).toEqual([1, 25, 'Two bookings today']);
    expect(reading.rows!.length).toBeLessThan(25);
    expect(fitted(screen({ rows: rows(25, 700), rows_total: 400 })).rows_total).toBe(400);
  });

  it('then shortens the words of the screen, keeping their end, where a conversation has its last message', () => {
    const reading = fitted(screen({ text: `${'a'.repeat(20_000)} the last message` }));
    expect(length(reading)).toBeLessThanOrEqual(MAX_READING);
    expect(reading.text?.startsWith('…')).toBe(true);
    expect(reading.text?.endsWith('the last message')).toBe(true);
  });

  it('then shows fewer options of each choice and the start of long values', () => {
    const options = Array.from({ length: 50 }, (_, i) => `Option number ${i} ${'o'.repeat(20)}`);
    const reading = fitted(screen({ forms: [{ fields: Array.from({ length: 20 }, (_, i) => field(i, { kind: 'choice', options, value: 'v'.repeat(900) })), buttons: [] }] }));
    expect(length(reading)).toBeLessThanOrEqual(MAX_READING);
    const first = reading.forms?.[0].fields[0];
    expect([first?.options?.length, (first?.value as string).length, reading.forms?.[0].fields.length]).toEqual([10, 201, 20]);
  });

  it('at the end leaves out the controls that do not fit, saying the reading is incomplete', () => {
    const buttons = Array.from({ length: 900 }, (_, i) => ({ n: i, label: `View the record of a guest called number ${i}` }));
    const reading = fitted(screen({ buttons, fields: [field(1)] }));
    expect(length(reading)).toBeLessThanOrEqual(MAX_READING);
    expect([reading.incomplete, reading.fields?.length, reading.buttons.length < 900]).toEqual([true, 1, true]);
  });
});
