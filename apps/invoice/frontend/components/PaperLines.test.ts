import { describe, expect, it } from 'vitest';

import { mountInvoice } from '../__tests__/mount-invoice';
import { plain } from '../lib/format';
import type { InvoiceLineOut } from '../operations/invoices';
import PaperLines from './PaperLines.vue';

const EUR = { currency: 'EUR', decimals: 2 };

const line = (over: Partial<InvoiceLineOut> = {}): InvoiceLineOut => ({
  id: 'l1',
  position: 1,
  kind: 'item',
  description: 'Course',
  quantity: '2.000',
  unit_price: '1000.00',
  discount_amount: 0,
  tax_rate: '21.00',
  surcharge_rate: '0.00',
  tax_category_key: '',
  base_amount: 2000,
  tax_amount: 420,
  total_amount: 2420,
  product_id: null,
  service_id: null,
  subtotal: null,
  ...over,
});
const EMPTY = { quantity: '0', unit_price: '0', tax_rate: '0', base_amount: 0, tax_amount: 0, total_amount: 0 };

async function setup(lines: InvoiceLineOut[], locale: 'en' | 'es' = 'en') {
  const m = await mountInvoice(PaperLines, { props: { lines, money: EUR }, locale });
  const rows = (testid: string) => m.wrapper.findAll(`[data-testid="${testid}"]`).map((tr) => tr.findAll('td').map((td) => plain(td.text())));
  return { ...m, rows };
}

describe('PaperLines', () => {
  it('prints each item with its price WITHOUT VAT, its rate and its base', async () => {
    const s = await setup([line()]);
    expect(s.wrapper.findAll('th').map((th) => plain(th.text()))).toEqual(['Description', 'Qty', 'Price', 'Tax', 'Amount']);
    expect(s.rows('invoice-paper-line')).toEqual([['Course', '2', '€10.00', '21%', '€20.00']]);
  });

  it('prints a discount apart when a line has one', async () => {
    const s = await setup([line({ discount_amount: 200, base_amount: 1800 }), line({ id: 'l2', position: 2 })]);
    expect(s.wrapper.findAll('th').map((th) => plain(th.text()))).toEqual(['Description', 'Qty', 'Price', 'Disc.', 'Tax', 'Amount']);
    expect(s.rows('invoice-paper-line')).toEqual([
      ['Course', '2', '€10.00', '€2.00', '21%', '€18.00'],
      ['Course', '2', '€10.00', '', '21%', '€20.00'],
    ]);
  });

  it('prints a section across the sheet, closed by its subtotal under «Amount», and a note across without figures', async () => {
    const s = await setup([
      line({ id: 's1', position: 1, kind: 'section', description: 'Kitchen', subtotal: 2000, ...EMPTY }),
      line({ id: 'l2', position: 2 }),
      line({ id: 'n3', position: 3, kind: 'note', description: 'Tiles chosen by the customer', ...EMPTY }),
    ]);
    expect(s.wrapper.findAll('tbody tr').map((tr) => tr.attributes('data-testid'))).toEqual([
      'invoice-paper-line-section',
      'invoice-paper-line',
      'invoice-paper-line-note',
      'invoice-paper-line-subtotal',
    ]);
    expect(s.rows('invoice-paper-line-section')).toEqual([['Kitchen']]);
    expect(s.rows('invoice-paper-line-note')).toEqual([['Tiles chosen by the customer']]);
    expect(s.rows('invoice-paper-line-subtotal')).toEqual([['Subtotal', '€20.00']]);
    expect(s.wrapper.find('[data-testid="invoice-paper-line-section"] td').attributes('colspan')).toBe('5');
    expect(s.wrapper.find('[data-testid="invoice-paper-line-subtotal"] td').attributes('colspan')).toBe('4');
  });

  it('without lines says so across the sheet', async () => {
    const s = await setup([]);
    expect(s.wrapper.find('tbody td').attributes('colspan')).toBe('5');
    expect(plain(s.wrapper.find('tbody td').text())).toBe('— No lines —');
  });

  it('speaks Spanish', async () => {
    const s = await setup([line({ id: 's1', kind: 'section', description: 'Cocina', subtotal: 2000, ...EMPTY }), line({ id: 'l2', position: 2 })], 'es');
    expect(s.rows('invoice-paper-line-subtotal')).toEqual([['Subtotal', '20,00 €']]);
    expect(s.wrapper.findAll('th').map((th) => plain(th.text()))[0]).toBe('Descripción');
  });
});
