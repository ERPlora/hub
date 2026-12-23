import { describe, expect, it } from 'vitest';

import { parseDelimited } from '../../../../base/frontend/lib/table-file';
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
      { date: '2026-10-01', description: 'RECIBO IBERDROLA', details: '', amount: 12100 },
      { date: '2026-10-03', description: 'COMISION', details: '', amount: 900 },
    ]);
  });

  it('takes the charges column when the bank splits them', () => {
    const split = [['01/10/2026', 'CAFE', '1,50', ''], ['02/10/2026', 'VENTA', '', '20,00'], ['03/10/2026', 'TASA', '-3,00', '']];
    expect(chargesOf(split, { date: 0, description: 1, debit: 2 })).toEqual([
      { date: '2026-10-01', description: 'CAFE', details: '', amount: 150 },
      { date: '2026-10-03', description: 'TASA', details: '', amount: 300 },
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
      { date: '2026-10-09', description: 'A', details: '', amount: 1 },
      { date: '2026-10-01', description: 'B', details: '', amount: 1 },
      { date: '2026-10-31', description: 'C', details: '', amount: 1 },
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

/** A business account's movements as a Spanish bank's Excel brings them: the bank's own block above the header (the
 *  holder, the account, the dates asked), the operation and value dates, the kind of movement, who was paid and the
 *  remarks apart, signed amounts with a decimal comma. Every datum is made up. */
const ACCOUNT_SHEET = {
  headers: ['Histórico de movimientos'],
  rows: [
    ['', ''], ['Titular', 'EMPRESA DE PRUEBA SL'], ['Cuenta', 'ES00 0000 0000 0000 0000 0000'], ['Divisa', 'EUR'],
    ['Desde', '01/10/2026'], ['Hasta', '31/10/2026'], ['', ''], ['', ''], ['', ''], ['', ''], ['', ''], ['', ''], ['', ''],
    ['', ''],
    ['F. CONTABLE', 'F. VALOR', 'CÓDIGO', 'CONCEPTO', 'BENEFICIARIO/ORDENANTE', 'OBSERVACIONES', 'IMPORTE', 'SALDO', 'DIVISA', 'OFICINA', 'REMESA'],
    ['03/10/2026', '03/10/2026', '001', 'ADEUDO A SU CARGO', 'LUZ DEL NORTE SA', 'N 2026001 LUZ DEL NORTE SA', '-121,00', '4.879,00', 'EUR', '0001', ''],
    ['05/10/2026', '05/10/2026', '002', 'ADEUDO A SU CARGO', 'SEGUROS LA AMABLE', '', '-45,90', '4.833,10', 'EUR', '0001', ''],
    ['07/10/2026', '07/10/2026', '003', 'TRANSFERENCIAS', 'CLIENTE DE PRUEBA', 'FACTURA 0001', '500,00', '5.333,10', 'EUR', '0001', ''],
    ['10/10/2026', '10/10/2026', '004', 'ADEUDO MENSUAL DE TARJETA', '', '', '-318,40', '5.014,70', 'EUR', '0001', ''],
  ].map((values, index) => ({ line: index + 2, values })),
};

describe('a Spanish bank account sheet', () => {
  it('finds its header under the bank block and takes who was paid and the remarks as details', () => {
    const statement = readStatement(ACCOUNT_SHEET);
    expect(statement.mapping).toEqual({ date: 0, description: 3, details: [4, 5], amount: 6 });
    expect(chargesOf(statement.rows, statement.mapping)).toEqual([
      { date: '2026-10-03', description: 'ADEUDO A SU CARGO', details: 'LUZ DEL NORTE SA · N 2026001 LUZ DEL NORTE SA', amount: 12100 },
      { date: '2026-10-05', description: 'ADEUDO A SU CARGO', details: 'SEGUROS LA AMABLE', amount: 4590 },
      { date: '2026-10-10', description: 'ADEUDO MENSUAL DE TARJETA', details: '', amount: 31840 },
    ]);
  });

  it('keeps no details when no column brings them', () => {
    expect(guessMapping(['Fecha', 'Concepto', 'Importe'])).toEqual({ date: 0, description: 1, amount: 2 });
  });

  it('never takes the description column again as a detail', () => {
    expect(guessMapping(['Fecha', 'Observaciones', 'Importe'])).toEqual({ date: 0, description: 1, amount: 2 });
  });
});

/** A card's movements as the bank's Excel brings them: the card's own block above the header, the operation date as a
 *  date cell (which the sheet reader writes as `2026-10-03`), the shop in the description, the kind of movement apart
 *  and signed amounts, a refund positive. Every datum is made up. */
const CARD_SHEET = {
  headers: ['Listado de movimientos de tarjetas'],
  rows: [
    ...Array.from({ length: 15 }, (_, index) => (index === 2 ? ['Tarjeta', '0000 **** **** 0000'] : index === 4 ? ['Titular', 'EMPRESA DE PRUEBA SL'] : ['', ''])),
    ['', ''],
    ['FECHA DE OPERACIÓN', 'CONCEPTO', 'TIPO DE MOVIMIENTO', 'IMPORTE', 'DIVISA'],
    ['2026-10-03', 'FERRETERIA EL CLAVO', 'COMPRA', '-23.5', 'EUR'],
    ['2026-10-08', 'SUSCRIPCION DE PRUEBA SUB', 'COMPRA', '-180', 'EUR'],
    ['2026-10-09', 'FERRETERIA EL CLAVO', 'DEVOLUCION', '23.5', 'EUR'],
  ].map((values, index) => ({ line: index + 2, values })),
};

describe('a card sheet', () => {
  it('finds its header under the card block and reads the shops as the charges', () => {
    const statement = readStatement(CARD_SHEET);
    expect(statement.headers[0]).toBe('FECHA DE OPERACIÓN');
    expect(statement.mapping).toEqual({ date: 0, description: 1, amount: 3 });
    expect(chargesOf(statement.rows, statement.mapping)).toEqual([
      { date: '2026-10-03', description: 'FERRETERIA EL CLAVO', details: '', amount: 2350 },
      { date: '2026-10-08', description: 'SUSCRIPCION DE PRUEBA SUB', details: '', amount: 18000 },
    ]);
  });
});

/** The same kind of account as a bank's CSV brings it: the bank's own lines above the header written as they are, without
 *  the empty cells a sheet would give them (a title alone, or the account with a single semicolon), a blank line, and
 *  charges and credits in two columns with a decimal comma. Every datum is made up. */
const accountCsv = (above: string): string =>
  [
    above,
    '',
    'Fecha;Concepto;Beneficiario;Observaciones;Cargo;Abono;Saldo',
    '04/11/2026;RECIBO LUZ;LUZ DEL NORTE SA;N 2026001;121,00;;4.879,00',
    '06/11/2026;TRANSFERENCIA;CLIENTE DE PRUEBA;FACTURA 0001;;500,00;5.379,00',
    '30/11/2026;COMISION MANTENIMIENTO;;;9,00;;5.370,00',
  ].join('\n');

describe('a Spanish bank account CSV', () => {
  it.each(['Movimientos de la cuenta ES00 0000 0000 0000 0000 0000', 'Cuenta;ES00 0000 0000 0000 0000 0000'])(
    'finds its header under «%s» and reads its charges, as from its Excel',
    (above) => {
      const statement = readStatement(parseDelimited(accountCsv(above)));
      expect(statement.mapping).toEqual({ date: 0, description: 1, details: [2, 3], debit: 4 });
      expect(summaryOf(chargesOf(statement.rows, statement.mapping))).toEqual({ count: 2, from: '2026-11-04', to: '2026-11-30' });
    },
  );
});
