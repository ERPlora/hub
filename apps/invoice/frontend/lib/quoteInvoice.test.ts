// What the sheet of a quote's invoice starts with (INVOICE-F35): what is left to invoice of the quote, each item with the
// quantity its invoices have not taken and a section with its notes while one of its items lacks something, typed as a
// person would and each item naming the quote's item it invoices.
import { describe, expect, it } from 'vitest';

import type { QuoteLineOut } from '../../../../frontend/generated/operation-types/invoice';
import { invoiceLinesOf, rowsToInvoice, taxChangedSince } from './quoteInvoice';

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
  invoice_tax_rate: null,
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

  it('leaves out a section invoiced in full, its title and its notes', () => {
    const rows = rowsToInvoice([
      text(1, 'section', 'Hours of work'),
      item(2, 'Assembly', '4.000', '4.000'),
      text(3, 'note', 'Set up and cleared away the same day'),
      item(4, 'Waiters', '6.000', '6.000'),
      text(5, 'section', 'Materials'),
      item(6, 'Cement', '3.000', '1.000'),
    ]);
    expect(shown(rows)).toEqual([
      ['section', 'Materials', '0.000'],
      ['item', 'Cement', '2'],
    ]);
  });

  it('brings a note with its section while one of its items lacks something', () => {
    const rows = rowsToInvoice([
      text(1, 'section', 'Room'),
      item(2, 'Room hire', '1.000', '1.000'),
      text(3, 'note', 'The room is handed over clean'),
      item(4, 'Cleaning', '2.000', '1.000'),
    ]);
    expect(shown(rows)).toEqual([
      ['section', 'Room', '0.000'],
      ['note', 'The room is handed over clean', '0.000'],
      ['item', 'Cleaning', '1'],
    ]);
  });

  it('leaves out a note before the first section once the items around it are invoiced', () => {
    const rows = rowsToInvoice([item(1, 'Hours', '20.000', '20.000'), text(2, 'note', 'Done on Monday'), text(3, 'section', 'Materials'), item(4, 'Cement', '3.000')]);
    expect(shown(rows)).toEqual([
      ['section', 'Materials', '0.000'],
      ['item', 'Cement', '3'],
    ]);
  });

  it('keeps bringing a section with no items, with its notes', () => {
    const rows = rowsToInvoice([
      text(1, 'section', 'Labour'),
      item(2, 'Hours', '20.000', '20.000'),
      text(3, 'section', 'Terms'),
      text(4, 'note', 'Paid within 30 days'),
      text(5, 'section', 'Extras'),
    ]);
    expect(shown(rows)).toEqual([
      ['section', 'Terms', '0.000'],
      ['note', 'Paid within 30 days', '0.000'],
    ]);
  });
});

describe('invoiceLinesOf', () => {
  it('types what is left as the sheet keeps it, each item naming the quote’s item it invoices', () => {
    const lines = invoiceLinesOf([text(1, 'section', 'Labour'), item(2, 'Hours', '20.000', '8.000')], 'es', EUR);
    expect(lines).toEqual([
      { uid: 1, kind: 'section', description: 'Labour', quantity: '', price: '', taxRate: '' },
      { uid: 2, kind: 'item', description: 'Hours', quantity: '12', price: '40,00', taxRate: '21', source: 2 },
    ]);
  });
});

/** An item of the catalog whose tax category gives `today` today, as the quote reads it. */
const catalogItem = (position: number, description: string, today: string | null, invoiced = '0.000'): QuoteLineOut => ({
  ...item(position, description, '2.000', invoiced),
  tax_category_key: 'product.generic',
  product_id: 'p1',
  invoice_tax_rate: today,
});

describe('invoiceLinesOf with the rate of today', () => {
  it('starts an item of the catalog with the rate its invoice takes today, and a typed one with its own', () => {
    const lines = invoiceLinesOf([catalogItem(1, 'Shampoo', '22.00'), item(2, 'Hours', '20.000')], 'es', EUR);
    expect(lines.map((line) => [line.description, line.taxRate, line.taxCategoryKey])).toEqual([
      ['Shampoo', '22', 'product.generic'],
      ['Hours', '21', undefined],
    ]);
  });

  it('keeps the quote’s rate on an item whose category has no rule today', () => {
    const [line] = invoiceLinesOf([catalogItem(1, 'Roses', null)], 'es', EUR);
    expect(line.taxRate).toBe('21');
  });
});

describe('taxChangedSince', () => {
  it('goes by the rates of the day of the invoice once the sheet knows them', () => {
    const lines = [catalogItem(1, 'Shampoo', '22.00')];
    const on = (rate: string) => new Map([[lines[0].tax_category_key, { tax_category_key: lines[0].tax_category_key, tax_rate: rate, surcharge_rate: '0' }]]);
    expect(taxChangedSince(lines, on('21.00'))).toBe(false);
    expect(taxChangedSince(lines, on('22.00'))).toBe(true);
  });

  it('says so when an item left to invoice takes another rate today', () => {
    expect(taxChangedSince([catalogItem(1, 'Shampoo', '22.00'), item(2, 'Hours', '20.000')])).toBe(true);
  });

  it('says nothing while every item takes the quote’s rate, has none today or is typed', () => {
    expect(taxChangedSince([catalogItem(1, 'Shampoo', '21.00'), catalogItem(2, 'Roses', null), item(3, 'Hours', '20.000')])).toBe(false);
  });

  it('says nothing of an item already invoiced in full', () => {
    expect(taxChangedSince([catalogItem(1, 'Shampoo', '22.00', '2.000'), item(2, 'Hours', '20.000')])).toBe(false);
  });
});
