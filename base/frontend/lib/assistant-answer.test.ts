// What an operation answered as the model hears it: amounts in their currency, each date with its day of the week and the
// days of the week kept as a number with their name. It repeats what it reads, so it never has to work any of it out.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { AnswerMarks } from '../operations/catalog';
import { AMOUNTS_IN_CENTS, answerTold } from './assistant-answer';

const EUR = { currency: 'EUR', decimals: 2 };
/** The answer as told, with plain spaces. */
const told = (result: unknown, marks: AnswerMarks | undefined, money: typeof EUR | undefined = EUR) =>
  JSON.parse(JSON.stringify(answerTold(result, marks, { zone: 'Europe/Madrid', money })).replaceAll('\u00a0', ' ')) as unknown;

beforeEach(() => void (document.documentElement.lang = 'es'));
afterEach(() => void (document.documentElement.lang = ''));

describe('answerTold', () => {
  it('tells the price of a haircut in euros, not as 2500', () => {
    const result = { total: 2, rows: [{ name: 'Corte de mujer', price: 2500, duration_minutes: 45 }, { name: 'Peinado', price: 2000, duration_minutes: 30 }] };
    expect(told(result, { 'rows.price': 'money' })).toEqual({
      result: { total: 2, rows: [{ name: 'Corte de mujer', price: '25,00 €', duration_minutes: 45 }, { name: 'Peinado', price: '20,00 €', duration_minutes: 30 }] },
    });
  });

  it('tells the sale to void at 10,50 €, not at 1050', () => {
    const sale = { number: '20261231-0006', total_amount: 1050, payments: [{ method_name: 'Tarjeta', amount: 1050 }] };
    expect(told(sale, { total_amount: 'money', 'payments.amount': 'money' })).toEqual({
      result: { number: '20261231-0006', total_amount: '10,50 €', payments: [{ method_name: 'Tarjeta', amount: '10,50 €' }] },
    });
  });

  it('writes an amount as the screens do in the language of the person', () => {
    document.documentElement.lang = 'en';
    expect(told({ price: 350 }, { price: 'money' })).toEqual({ result: { price: '€3.50' } });
  });

  it('tells an amount in the currency of the nearest object that names one', () => {
    const result = { spent: 360, list: { currency: 'JPY', items: [{ price: 950 }, { currency: 'USD', price: 950 }] } };
    const marks: AnswerMarks = { spent: 'money', 'list.items.price': 'money' };
    expect(told(result, marks)).toEqual({ result: { spent: '3,60 €', list: { currency: 'JPY', items: [{ price: '950 ¥' }, { currency: 'USD', price: '9,50 $' }] } } });
  });

  it('tells a list of amounts one by one, and leaves an empty one', () => {
    expect(told({ tips: [100, 250], refund: null }, { tips: 'money', refund: 'money' })).toEqual({ result: { tips: ['1,00 €', '2,50 €'], refund: null } });
  });

  it('says that a series of the Wednesdays is on a Wednesday', () => {
    expect(told({ rows: [{ day_of_week: 2, start_date: '2027-01-13' }] }, { 'rows.day_of_week': 'weekday' })).toEqual({
      result: { rows: [{ day_of_week: '2 (Wed)', start_date: '2027-01-13 (Wed)' }] },
    });
  });

  it('puts a moment on the clock of the business before saying its day', () => {
    expect(told({ start: '2026-12-31T23:30:00Z' }, {})).toEqual({ result: { start: '2027-01-01T00:30:00+01:00 (Fri)' } });
  });

  it('warns that the amounts are in cents when it does not know which data are amounts or their currency', () => {
    expect(told({ price: 2500, day: '2027-01-01' }, undefined)).toEqual({ result: { price: 2500, day: '2027-01-01 (Fri)' }, note: AMOUNTS_IN_CENTS });
    expect(answerTold({ price: 2500 }, { price: 'money' }, { zone: undefined, money: undefined })).toEqual({ result: { price: 2500 }, note: AMOUNTS_IN_CENTS });
    expect(answerTold({ total: 2500 }, {}, { zone: undefined, money: undefined })).toEqual({ result: { total: 2500 } });
  });
});
