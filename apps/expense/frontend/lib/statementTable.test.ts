import { describe, expect, it } from 'vitest';

import { chargesOf, findHeader, guessMapping, parseCents, parseDay, readStatement, summaryOf } from './statementTable';

describe('parseDay', () => {
  it.each([
    ['31/12/2026', '2026-12-31'],
    ['3/1/2026', '2026-01-03'],
    ['31-12-2026', '2026-12-31'],
    ['31.12.2026', '2026-12-31'],
    ['31/12/26', '2026-12-31'],
    ['2026-12-31', '2026-12-31'],
    ['2026-12-31 10:30', '2026-12-31'],
    ['2026/12/31', '2026-12-31'],
  ])('reads %s', (text, day) => {
    expect(parseDay(text)).toBe(day);
  });

  it.each(['', 'Saldo', '31/02/2026', '2026-13-01', '12345'])('says %s is no day', (text) => {
    expect(parseDay(text)).toBeNull();
  });
});

describe('parseCents', () => {
  it.each([
    ['-1.234,56', -123456],
    ['1.234,56', 123456],
    ['-45,00 €', -4500],
    ['-45,5', -4550],
    ['-1234.56', -123456],
    ['1,234.56', 123456],
    ['12.500', 1250000],
    ['-12,500', -1250000],
    ['(45.00)', -4500],
    ['45,00-', -4500],
    ['EUR -9,99', -999],
    ['-0.005', -1],
    ['0', 0],
  ])('reads %s', (text, cents) => {
    expect(parseCents(text)).toBe(cents);
  });

  it.each(['', 'Importe', '-', '1,2,3', '12a'])('says %s is no amount', (text) => {
    expect(parseCents(text)).toBeNull();
  });
});

describe('guessMapping', () => {
  it('reads a Spanish bank with a signed amount, preferring the operation date to the value date', () => {
    expect(guessMapping(['Fecha valor', 'Fecha operación', 'Concepto', 'Importe (€)', 'Saldo'])).toEqual({
      date: 1, description: 2, amount: 3,
    });
  });

  it('reads a bank that splits charges and credits', () => {
    expect(guessMapping(['Fecha contable', 'Descripción', 'Cargo', 'Abono', 'Saldo'])).toEqual({
      date: 0, description: 1, debit: 2,
    });
  });

  it('reads English headers', () => {
    expect(guessMapping(['Date', 'Description', 'Amount', 'Balance'])).toEqual({ date: 0, description: 1, amount: 2 });
  });

  it('leaves out what it does not recognise', () => {
    expect(guessMapping(['Titular', 'Cuenta'])).toEqual({});
  });
});

describe('findHeader', () => {
  it('skips the rows a bank writes before its header', () => {
    const grid = [['Titular: ACME SL'], ['Cuenta', 'ES00 0000'], [], ['Fecha', 'Concepto', 'Importe'], ['01/10/2026', 'CAFE', '-1,50']];
    expect(findHeader(grid)).toBe(3);
  });

  it('says -1 when no row is a header', () => {
    expect(findHeader([['a', 'b'], ['c', 'd']])).toBe(-1);
  });
});

describe('chargesOf', () => {
  const rows = [
    ['01/10/2026', 'RECIBO IBERDROLA', '-121,00'],
    ['02/10/2026', 'TRANSFERENCIA RECIBIDA', '500,00'],
    ['', 'Saldo anterior', ''],
    ['03/10/2026', 'COMISION', '-9,00'],
  ];

  it('keeps the charges of a signed amount, in positive cents, and leaves the income out', () => {
    expect(chargesOf(rows, { date: 0, description: 1, amount: 2 })).toEqual([
      { date: '2026-10-01', description: 'RECIBO IBERDROLA', amount: 12100 },
      { date: '2026-10-03', description: 'COMISION', amount: 900 },
    ]);
  });

  it('takes the charges column when the bank splits them', () => {
    const split = [['01/10/2026', 'CAFE', '1,50', ''], ['02/10/2026', 'VENTA', '', '20,00'], ['03/10/2026', 'TASA', '-3,00', '']];
    expect(chargesOf(split, { date: 0, description: 1, debit: 2 })).toEqual([
      { date: '2026-10-01', description: 'CAFE', amount: 150 },
      { date: '2026-10-03', description: 'TASA', amount: 300 },
    ]);
  });

  it('has none without a date or an amount column', () => {
    expect(chargesOf(rows, { description: 1, amount: 2 })).toEqual([]);
    expect(chargesOf(rows, { date: 0, description: 1 })).toEqual([]);
  });
});

describe('summaryOf', () => {
  it('says how many charges and from which day to which', () => {
    const charges = [
      { date: '2026-10-09', description: 'A', amount: 1 },
      { date: '2026-10-01', description: 'B', amount: 1 },
      { date: '2026-10-31', description: 'C', amount: 1 },
    ];
    expect(summaryOf(charges)).toEqual({ count: 3, from: '2026-10-01', to: '2026-10-31' });
    expect(summaryOf([])).toEqual({ count: 0, from: null, to: null });
  });
});

describe('readStatement', () => {
  it('finds the header, guesses the columns and keeps the rows under it', () => {
    const statement = readStatement({
      headers: ['Movimientos de la cuenta'],
      rows: [
        { line: 2, values: ['Fecha', 'Concepto', 'Importe'] },
        { line: 3, values: ['01/10/2026', 'CAFE', '-1,50'] },
      ],
    });
    expect(statement).toEqual({
      headers: ['Fecha', 'Concepto', 'Importe'],
      rows: [['01/10/2026', 'CAFE', '-1,50']],
      mapping: { date: 0, description: 1, amount: 2 },
    });
  });

  it('takes the first row as the header when none is recognised', () => {
    const statement = readStatement({ headers: ['a', 'b'], rows: [{ line: 2, values: ['1', '2'] }] });
    expect(statement).toEqual({ headers: ['a', 'b'], rows: [['1', '2']], mapping: {} });
  });
});
