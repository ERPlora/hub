// What the sheet of a quote's invoice starts with (INVOICE-F35): what is left to invoice of the quote, each item with the
// quantity its invoices have not taken, a section only with a row it heads and every note, typed as a person would and
// each item naming the quote's item it invoices.
import { describe, expect, it } from 'vitest';

import type { QuoteLineOut } from '../operations/quotes';
import { invoiceLinesOf, rowsToInvoice } from './quoteInvoice';

const EUR = { currency: 'EUR', decimals: 2 };

const item = (position: number, description: string, quantity: string, invoiced = '0.000'): QuoteLineOut => ({
  position,
  kind: 'item',
  description,
  quantity,
  unit_price: '4000.00',
  tax_rate: '21.00',
  base_amount: 0,
  tax_amount: 0,
  total_amount: 0,
  subtotal: null,
  invoiced_quantity: invoiced,
  tax_category_key: '',
  product_id: null,
  service_id: null,
});

const text = (position: number, kind: 'section' | 'note', description: string): QuoteLineOut => ({
  ...item(position, description, '0.000'),
  kind,
  unit_price: '0.00',
  tax_rate: '0.00',
  subtotal: kind === 'section' ? 0 : null,
});

const shown = (rows: QuoteLineOut[]) => rows.map((row) => [row.kind, row.description, row.quantity]);

describe('rowsToInvoice', () => {
  it('leaves every row while nothing is invoiced', () => {
    const rows = rowsToInvoice([text(1, 'section', 'Labour'), item(2, 'Hours', '20.000'), text(3, 'note', 'On site')]);
    expect(shown(rows)).toEqual([
      ['section', 'Labour', '0.000'],
      ['item', 'Hours', '20'],
      ['note', 'On site', '0.000'],
    ]);
  });

  it('brings each item with the quantity its invoices have not taken, and none already taken in full', () => {
    const rows = rowsToInvoice([item(1, 'Hours', '20.000', '12.500'), item(2, 'Travel', '1.000', '1.000'), item(3, 'Extra', '2.000', '3.000')]);
    expect(shown(rows)).toEqual([['item', 'Hours', '7.5']]);
  });

  it('brings a section only with a row it heads, and every note with its section', () => {
    const rows = rowsToInvoice([
      text(1, 'section', 'Labour'),
      item(2, 'Hours', '20.000', '20.000'),
      text(3, 'section', 'Materials'),
      item(4, 'Cement', '3.000', '1.000'),
      text(5, 'section', 'Cleaning'),
      item(6, 'Skip', '1.000', '1.000'),
      text(7, 'note', 'Done on Monday'),
    ]);
    expect(shown(rows)).toEqual([
      ['section', 'Materials', '0.000'],
      ['item', 'Cement', '2'],
      ['section', 'Cleaning', '0.000'],
      ['note', 'Done on Monday', '0.000'],
    ]);
  });
});

describe('invoiceLinesOf', () => {
  it('types what is left as the sheet keeps it, each item naming the quote’s item it invoices', () => {
    const lines = invoiceLinesOf([text(1, 'section', 'Labour'), item(2, 'Hours', '20.000', '8.000')], 'es', EUR);
    expect(lines).toEqual([
      { uid: 1, kind: 'section', description: 'Labour', quantity: '', price: '', taxRate: '' },
      { uid: 2, kind: 'item', description: 'Hours', quantity: '12', price: '40', taxRate: '21', source: 2 },
    ]);
  });
});
