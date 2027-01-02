// The lines of an open invoice (INVOICE-F17; the old detail's table): «#», «Description», «Qty», «Price»
// (WITHOUT VAT, RD 1619/2012 art. 6.1.f), «Disc.» when a line has one, the rate named by the tax the invoice
// declares («VAT %», «IGIC %», «IPSI %»; «Tax %» when it mixes them), «Base», «Tax», «Total», every
// amount the server's in the page's language (a rectifying line with its sign; a surcharge next to its rate).
// Narrow, each line is a block whose cells name their column. Without lines, «No detail lines.».
import { describe, expect, it } from 'vitest';

import { invoiceLine } from '../__tests__/invoice-line';
import { mountInvoice } from '../__tests__/mount-invoice';
import { plain } from '../lib/format';
import type { InvoiceLineOut } from '../../../../frontend/generated/operation-types/invoice';
import InvoiceLinesTable from './InvoiceLinesTable.vue';

const line = (over: Partial<InvoiceLineOut> = {}): InvoiceLineOut =>
  invoiceLine({ description: 'Shampoo', tax_category_key: 'product.generic', ...over });

async function setup(lines: InvoiceLineOut[], locale: 'en' | 'es' = 'en', taxes: string[] = ['vat'], money = { currency: 'EUR', decimals: 2 }) {
  const m = await mountInvoice(InvoiceLinesTable, { props: { lines, taxes, money }, locale });
  const cells = () => m.wrapper.findAll('[data-testid="invoice-line-row"]').map((row) => row.findAll('td').map((td) => plain(td.text())));
  return { ...m, cells };
}

describe('InvoiceLinesTable', () => {
  it('paints the eight columns of each line with the server’s figures', async () => {
    const s = await setup([line(), line({ id: 'l2', position: 2, description: 'Wax', quantity: '-1.000', unit_price: '500.00', tax_rate: '21.00', surcharge_rate: '5.20', base_amount: -500, tax_amount: -131, total_amount: -631 })]);
    expect(s.wrapper.findAll('th').map((th) => th.text())).toEqual(['#', 'Description', 'Qty', 'Price', 'VAT %', 'Base', 'Tax', 'Total']);
    expect(s.cells()).toEqual([
      ['1', 'Shampoo', '2', '€10.00', '21%', '€20.00', '€4.20', '€24.20'],
      ['2', 'Wax', '-1', '€5.00', '21% + 5.2%', '-€5.00', '-€1.31', '-€6.31'],
    ]);
    // Narrow, every cell says its column.
    expect(s.wrapper.findAll('[data-testid="invoice-line-row"] td').map((td) => td.attributes('data-label')).slice(0, 8)).toEqual([
      '#',
      'Description',
      'Qty',
      'Price',
      'VAT %',
      'Base',
      'Tax',
      'Total',
    ]);
  });

  it('names the rate by the tax the invoice declares: IGIC or IPSI in their territories, «Tax %» when mixed', async () => {
    const header = async (taxes: string[], locale: 'en' | 'es' = 'en') => (await setup([line()], locale, taxes)).wrapper.findAll('th')[4].text();
    expect(await header(['igic'])).toBe('IGIC %');
    expect(await header(['ipsi', 'ipsi'])).toBe('IPSI %');
    expect(await header(['igic', 'vat'])).toBe('Tax %');
    expect(await header(['igic'], 'es')).toBe('IGIC %');
    expect(await header(['igic', 'vat'], 'es')).toBe('Imp. %');
  });

  it('without lines says «No detail lines.»', async () => {
    const s = await setup([]);
    expect(s.find('invoice-detail-no-lines').text()).toBe('No detail lines.');
    expect(s.find('invoice-detail-lines').exists()).toBe(false);
  });

  it('paints a line sold by weight with its unit and the price per that unit, a rectifying one with its sign', async () => {
    const prawns = { description: 'Gambas', unit: 'kg' as const, unit_price: '2908.00', tax_rate: '10.00' };
    const s = await setup(
      [
        line({ ...prawns, quantity: '0.250', base_amount: 727, tax_amount: 73, total_amount: 800 }),
        line({ ...prawns, id: 'l2', position: 2, quantity: '-0.250', base_amount: -727, tax_amount: -73, total_amount: -800 }),
      ],
      'es',
    );
    expect(s.cells()).toEqual([
      ['1', 'Gambas', '0,25 kg', '29,08 € / kg', '10 %', '7,27 €', '0,73 €', '8,00 €'],
      ['2', 'Gambas', '-0,25 kg', '29,08 € / kg', '10 %', '-7,27 €', '-0,73 €', '-8,00 €'],
    ]);
  });

  it('speaks Spanish', async () => {
    const s = await setup([line()], 'es');
    expect(s.wrapper.findAll('th').map((th) => th.text())).toEqual(['#', 'Descripción', 'Cant.', 'Precio', 'IVA %', 'Base', 'Impuesto', 'Total']);
    expect(s.cells()[0].slice(3)).toEqual(['10,00 €', '21 %', '20,00 €', '4,20 €', '24,20 €']);
  });

  it('shows the discount apart when a line has one, the price before it', async () => {
    const s = await setup([line({ discount_amount: 200, base_amount: 1800, tax_amount: 378, total_amount: 2178 }), line({ id: 'l2', position: 2 })]);
    expect(s.wrapper.findAll('th').map((th) => th.text())).toEqual(['#', 'Description', 'Qty', 'Price', 'Disc.', 'VAT %', 'Base', 'Tax', 'Total']);
    expect(s.cells()).toEqual([
      ['1', 'Shampoo', '2', '€10.00', '€2.00', '21%', '€18.00', '€3.78', '€21.78'],
      ['2', 'Shampoo', '2', '€10.00', '', '21%', '€20.00', '€4.20', '€24.20'],
    ]);
  });

  it('paints a line of an invoice in zlotys in zlotys (flow business-currency)', async () => {
    const s = await setup([line()], 'en', ['vat'], { currency: 'PLN', decimals: 2 });
    expect(s.cells()[0]).toContain('zł 24.20');
    expect(s.cells()[0].join(' ')).not.toContain('€');
  });

  describe('with sections and notes', () => {
    const empty = { quantity: '0', unit_price: '0', tax_rate: '0', base_amount: 0, tax_amount: 0, total_amount: 0 };
    const section = (position: number, description: string, subtotal: number) => line({ id: `s${position}`, position, kind: 'section', description, subtotal, ...empty });
    const note = (position: number, description: string) => line({ id: `n${position}`, position, kind: 'note', description, ...empty });
    const LINES = [
      section(1, 'Kitchen', 2000),
      line({ id: 'l2', position: 2 }),
      note(3, 'Tiles chosen by the customer'),
      section(4, 'Bathroom', 500),
      line({ id: 'l5', position: 5, description: 'Tap', quantity: '1.000', unit_price: '500.00', base_amount: 500, tax_amount: 105, total_amount: 605 }),
    ];
    const kinds = (s: Awaited<ReturnType<typeof setup>>) => s.wrapper.findAll('tbody tr').map((tr) => tr.attributes('data-testid'));
    const texts = (s: Awaited<ReturnType<typeof setup>>, testid: string) => s.wrapper.findAll(`[data-testid="${testid}"]`).map((tr) => tr.findAll('td').map((td) => plain(td.text())));

    it('paints a section as a title across the table and closes its group with its subtotal', async () => {
      const s = await setup(LINES);
      expect(kinds(s)).toEqual([
        'invoice-line-section',
        'invoice-line-row',
        'invoice-line-note',
        'invoice-line-subtotal',
        'invoice-line-section',
        'invoice-line-row',
        'invoice-line-subtotal',
      ]);
      expect(texts(s, 'invoice-line-section')).toEqual([['Kitchen'], ['Bathroom']]);
      expect(s.wrapper.find('[data-testid="invoice-line-section"] td').attributes('colspan')).toBe('8');
      expect(texts(s, 'invoice-line-subtotal')).toEqual([
        ['Subtotal', '€20.00', ''],
        ['Subtotal', '€5.00', ''],
      ]);
    });

    it('puts a subtotal under the «Base» column, also when «Disc.» shows', async () => {
      const colspan = (s: Awaited<ReturnType<typeof setup>>) => s.wrapper.find('[data-testid="invoice-line-subtotal"] td').attributes('colspan');
      const s = await setup(LINES);
      expect(s.wrapper.findAll('th')[Number(colspan(s))].text()).toBe('Base');
      const discounted = await setup([...LINES, line({ id: 'l6', position: 6, discount_amount: 100 })]);
      expect(discounted.wrapper.findAll('th')[Number(colspan(discounted))].text()).toBe('Base');
    });

    it('paints a note across the table without figures', async () => {
      const s = await setup(LINES);
      expect(texts(s, 'invoice-line-note')).toEqual([['Tiles chosen by the customer']]);
      expect(s.wrapper.find('[data-testid="invoice-line-note"] td').attributes('colspan')).toBe('8');
    });

    it('numbers only the items', async () => {
      const s = await setup(LINES);
      expect(s.cells().map((row) => row.slice(0, 2))).toEqual([
        ['1', 'Shampoo'],
        ['2', 'Tap'],
      ]);
    });

    it('narrow, a subtotal says «Subtotal» next to its amount and a section or note is its text alone', async () => {
      const s = await setup(LINES, 'es');
      const amount = s.wrapper.find('[data-testid="invoice-line-subtotal"] td:nth-child(2)');
      expect(amount.attributes('data-label')).toBe('Subtotal');
      expect(s.wrapper.find('[data-testid="invoice-line-section"] td').attributes('data-label')).toBeUndefined();
      expect(texts(s, 'invoice-line-subtotal')[0]).toEqual(['Subtotal', '20,00 €', '']);
    });
  });

  it('paints a quote’s lines, which carry neither a discount nor a surcharge', async () => {
    const quoteLine = { position: 1, kind: 'item' as const, description: 'Hours of work', quantity: '20.000', unit_price: '4000.00', tax_rate: '21.00', base_amount: 80000, tax_amount: 16800, total_amount: 96800, subtotal: null };
    const m = await mountInvoice(InvoiceLinesTable, { props: { lines: [quoteLine, { ...quoteLine, position: 2 }], taxes: ['vat'], money: { currency: 'EUR', decimals: 2 } } });
    const rows = m.wrapper.findAll('[data-testid="invoice-line-row"]').map((row) => row.findAll('td').map((td) => plain(td.text())));
    expect(rows[0]).toEqual(['1', 'Hours of work', '20', '€40.00', '21%', '€800.00', '€168.00', '€968.00']);
    expect(rows.map((row) => row[0])).toEqual(['1', '2']);
  });
});
