// Sections, notes, free blocks and «for the attention of» through the API of a running hub (apps/invoice/WORKBOOK.md):
// a quote keeps them and reads each section with its subtotal, a section with an amount is refused on its own row, and
// converting the accepted quote (INVOICE-F35) carries the rows, the attention and the blocks chosen into its invoice,
// whose money is its items'. What the run makes is deleted: the quotes first, as they point at their invoices.
import { expect, test } from '@playwright/test';

import { A, api, psql } from './helpers';
import { cleanInvoices, issuedIds, readyToInvoice } from './invoice-helpers';
import { stamp } from './sale-helpers';

const RUN = stamp();
const CUSTOMER = `e2e Presupuesto secciones ${RUN}`;
const TAX_DATA = { customer_tax_id: 'B12345674', customer_address: 'Calle Luna 3' };
const ROWS = [
  { kind: 'section', description: 'Migration of the shop' },
  { description: 'Hours of work', quantity: '10', unit_price: 4500, tax_rate: '21' },
  { kind: 'note', description: 'Billed by the hour.' },
  { kind: 'section', description: 'Upkeep' },
  { description: 'Months of upkeep', quantity: '2', unit_price: 3000, tax_rate: '21' },
];
const BLOCKS = [
  { kind: 'text', title: 'Scope', body: 'What is moved:\n- Products\n- Customers' },
  { kind: 'lines' },
  { kind: 'text', title: 'Not included', body: 'Hosting.' },
  { kind: 'annex', title: 'Annex I', body: 'The plan, week by week.' },
];

interface Row {
  kind: string;
  description: string;
  base_amount: number;
  subtotal: number | null;
}

interface Block {
  position: number;
  kind: string;
  title: string;
}

interface Document {
  id: string;
  number: string;
  attention: string;
  total_amount: number;
  lines: Row[];
  blocks: Block[];
  invoice?: { id: string; number: string } | null;
}

const rows = (document: Document) => document.lines.map((row) => [row.kind, row.description, row.subtotal]);
const blocks = (document: Document) => document.blocks.map((block) => [block.position, block.kind, block.title]);

test.afterAll(() => {
  const made = `select id from invoice_quote where customer_name like 'e2e Presupuesto secciones %'`;
  psql(
    [
      `delete from invoice_invoiceemail where quote_id in (${made})`,
      `delete from invoice_quoteline where quote_id in (${made})`,
      `delete from invoice_quote where id in (${made})`,
    ].join('; '),
  );
  cleanInvoices();
});

test('a quote keeps its sections, notes, blocks and attention, and its invoice carries the ones chosen', async ({ browser }) => {
  const ready = await readyToInvoice(browser);
  try {
    const refused = await api<{ error: { fields: Record<string, string> } }>(ready, A, 'POST', '/invoice/quotes', {
      customer_name: CUSTOMER,
      lines: [{ ...ROWS[0], quantity: '1' }, ROWS[1]],
    });
    expect([refused.status, Object.keys(refused.data.error.fields)]).toEqual([422, ['lines.0.quantity']]);

    const made = await api<Document>(ready, A, 'POST', '/invoice/quotes', {
      customer_name: CUSTOMER,
      lines: ROWS,
      blocks: BLOCKS,
      attention: 'Technical director',
    });
    expect(made.status, JSON.stringify(made.data)).toBe(201);
    const { number } = made.data;
    expect(rows(made.data)).toEqual([
      ['section', 'Migration of the shop', 45000],
      ['item', 'Hours of work', null],
      ['note', 'Billed by the hour.', null],
      ['section', 'Upkeep', 6000],
      ['item', 'Months of upkeep', null],
    ]);
    expect(made.data.total_amount).toBe(61710);

    const read = await api<Document>(ready, A, 'GET', `/invoice/quotes/detail?number=${number}`);
    expect([read.data.attention, blocks(read.data)]).toEqual(['Technical director', blocks(made.data)]);

    expect((await api(ready, A, 'POST', '/invoice/quotes/accept', { number })).status).toBe(200);
    const chosen = [BLOCKS[0], BLOCKS[1], BLOCKS[3]];
    const converted = await api<Document>(ready, A, 'POST', '/invoice/quotes/convert', { number, ...TAX_DATA, blocks: chosen });
    expect(converted.status, JSON.stringify(converted.data)).toBe(200);
    const link = converted.data.invoice as { id: string; number: string };
    issuedIds.add(link.id);

    const invoice = await api<Document>(ready, A, 'GET', `/invoice/invoices/detail?number=${link.number}`);
    expect(rows(invoice.data)).toEqual(rows(made.data));
    expect(blocks(invoice.data)).toEqual([
      [1, 'text', 'Scope'],
      [2, 'lines', ''],
      [3, 'annex', 'Annex I'],
    ]);
    expect([invoice.data.attention, invoice.data.total_amount]).toEqual(['Technical director', 61710]);
  } finally {
    await ready.close();
  }
});
