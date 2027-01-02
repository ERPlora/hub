// What an operation answered as the model hears it: amounts in their currency, each date with its day of the week and the
// days of the week kept as a number with their name. It repeats what it reads, so it never has to work any of it out.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { datumWords } from '../__tests__/datum-words';
import type { OperationWordsOut } from '../../../frontend/generated/operation-types/base';
import { AMOUNTS_IN_CENTS, answerTold, withCodes } from './assistant-answer';

const EUR = { currency: 'EUR', decimals: 2 };
/** The answer as told, with plain spaces. */
const told = (result: unknown, answer: OperationWordsOut['answer'] | undefined) =>
  JSON.parse(JSON.stringify(answerTold(result, answer && { answer, money: EUR }, { timezone: 'Europe/Madrid' })).replaceAll('\u00a0', ' ')) as unknown;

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
    const marks: OperationWordsOut['answer'] = { spent: 'money', 'list.items.price': 'money' };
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

  it('warns that the amounts are in cents when it does not know which data are amounts', () => {
    expect(told({ price: 2500, day: '2027-01-01' }, undefined)).toEqual({ result: { price: 2500, day: '2027-01-01 (Fri)' }, note: AMOUNTS_IN_CENTS });
  });
});

describe('the codes of a closed list', () => {
  const NAMES: OperationWordsOut['names'] = { 'rows.lifecycle_stage': { lead: 'Contacto' }, 'rows.source': { walk_in: 'En el local' }, 'scopes{}': { delete: 'Borrar' }, 'events.data{}.kind': { amount: 'Importe' } };
  const named = (result: unknown) => answerTold(result, { answer: {}, names: NAMES, money: EUR }, { timezone: 'Europe/Madrid' }).result;

  it('are told by the name their screens give them, in place of the code', () => {
    const customer = { name: 'Lucía Gómez', lifecycle_stage: 'lead', source: 'walk_in' };
    expect(named({ rows: [customer] })).toEqual({ rows: [{ name: 'Lucía Gómez', lifecycle_stage: 'Contacto', source: 'En el local' }] });
  });

  it('under the open keys of an object are told by the names of the object', () => {
    expect(named({ scopes: { customer: ['read', 'delete'], '*': ['delete'] } })).toEqual({ scopes: { customer: ['read', 'Borrar'], '*': ['Borrar'] } });
  });

  it('inside the objects under the open keys of an object are told by their names too', () => {
    const events = [{ event: 'sale.sale.completed', data: { total: { kind: 'amount', label: 'Total' } } }];
    expect(named({ events })).toEqual({ events: [{ event: 'sale.sale.completed', data: { total: { kind: 'Importe', label: 'Total' } } }] });
  });

  it('that their screens do not name, and the same text at another datum, are told as they are', () => {
    expect(named({ note: 'lead', rows: [{ lifecycle_stage: 'vip' }] })).toEqual({ note: 'lead', rows: [{ lifecycle_stage: 'vip' }] });
  });
});

describe('withCodes', () => {
  const fields = {
    lifecycle_stage: datumWords('Etapa', { options: { lead: 'Contacto', first_purchase: '1ª compra' } }),
    lines: datumWords('Líneas', { fields: { source: datumWords('Origen', { options: { walk_in: 'En el local' } }) } }),
    note: datumWords('Nota'),
  };

  it('sends the code of each name the model gives back where the operation takes a code, at any depth', () => {
    const sent = { lifecycle_stage: 'Contacto', lines: [{ source: 'en el local' }], note: 'Contacto' };
    expect(withCodes(sent, fields)).toEqual({ lifecycle_stage: 'lead', lines: [{ source: 'walk_in' }], note: 'Contacto' });
  });

  it('keeps a code, a text its words do not name and the data without words as they are', () => {
    const sent = { lifecycle_stage: 'first_purchase', lines: [{ source: 'Teléfono' }], other: 'Contacto' };
    expect(withCodes(sent, fields)).toEqual(sent);
    expect(withCodes(sent, undefined)).toEqual(sent);
  });
});
