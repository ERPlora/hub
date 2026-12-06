// A quote's PDF and its invoice through the API of a running hub (apps/invoice/WORKBOOK.md): INVOICE-F33, the quote
// downloads as an A4 PDF named after it; INVOICE-F35, once accepted it is issued as a manual invoice with its lines,
// left invoiced and linked with it both ways, and a second conversion is refused. INVOICE-F47, each item keeps the
// product or the service it came from and its tax category on the quote and on its invoice. What the run makes is
// deleted: the quotes first, as they point at their invoices.
import { expect, test } from '@playwright/test';

import { api } from './hub-api';
import { A } from './stack';
import { cleanInvoices, deleteQuotes, issuedIds, readyToInvoice } from './invoice-helpers';
import { stamp } from './sale-helpers';

const RUN = stamp();
const CUSTOMER = `e2e Presupuesto factura ${RUN}`;
const WORK = { description: 'Hours of work', quantity: '20', unit_price: 4000, tax_rate: '21' };
const TAX_DATA = { customer_tax_id: 'B12345674', customer_address: 'Calle Luna 3' };

interface Link {
  id: string;
  number: string;
}

interface Quote extends Link {
  status: string;
  total_amount: number;
  invoices: Link[];
}

interface Item {
  description: string;
  tax_rate: string;
  tax_category_key: string;
  product_id: string | null;
  service_id: string | null;
}

// Ids as the catalogue gives them: the quote and the invoice keep them as they were sent.
const SHAMPOO = '0193b2c4-0000-7000-8000-0000000000a1';
const PHYSIO = '0193b2c4-0000-7000-8000-0000000000a2';
const FROM_THE_CATALOG = [
  { description: 'Shampoo', quantity: '2', unit_price: 1000, tax_category_key: 'product.generic', product_id: SHAMPOO },
  { description: 'Physio session', quantity: '1', unit_price: 4000, tax_category_key: 'service.health', service_id: PHYSIO },
];
const KEPT = [
  ['Shampoo', '21.00', 'product.generic', SHAMPOO, null],
  ['Physio session', '0.00', 'service.health', null, PHYSIO],
];
const kept = (lines: Item[]) =>
  lines.map((line) => [line.description, line.tax_rate, line.tax_category_key, line.product_id, line.service_id]);

test.afterAll(() => {
  deleteQuotes(`select id from invoice_quote where customer_name like 'e2e Presupuesto factura %'`);
  cleanInvoices();
});

test('INVOICE-F33 and INVOICE-F35: a quote downloads as a PDF and, accepted, becomes its invoice once', async ({ browser }) => {
  const context = await readyToInvoice(browser);
  try {
    const made = await api<Quote>(context, A, 'POST', '/invoice/quotes', { customer_name: CUSTOMER, lines: [WORK] });
    expect(made.status).toBe(201);
    const { number } = made.data;

    const pdf = await api<{ filename: string; content_type: string; content_base64: string }>(
      context,
      A,
      'GET',
      `/invoice/quotes/pdf?number=${number}`,
    );
    expect([pdf.status, pdf.data.filename, pdf.data.content_type]).toEqual([200, `${number}.pdf`, 'application/pdf']);
    expect(Buffer.from(pdf.data.content_base64, 'base64').subarray(0, 5).toString()).toBe('%PDF-');

    const early = await api<{ error: { code: string } }>(context, A, 'POST', '/invoice/quotes/convert', { number, ...TAX_DATA });
    expect([early.status, early.data.error.code], 'a pending quote is not invoiced').toEqual([409, 'invoice.quote_not_accepted']);

    expect((await api(context, A, 'POST', '/invoice/quotes/accept', { number })).status).toBe(200);
    const converted = await api<Quote>(context, A, 'POST', '/invoice/quotes/convert', { number, ...TAX_DATA });
    expect([converted.status, converted.data.status], JSON.stringify(converted.data)).toEqual([200, 'invoiced']);
    const [link] = converted.data.invoices;
    issuedIds.add(link.id);

    const invoice = await api<{ quote: Link; total_amount: number; customer_name: string; lines: unknown[] }>(
      context,
      A,
      'GET',
      `/invoice/invoices/detail?number=${link.number}`,
    );
    expect([invoice.data.quote.number, invoice.data.total_amount, invoice.data.customer_name]).toEqual([number, 96800, CUSTOMER]);
    expect(invoice.data.lines).toHaveLength(1);
    const read = await api<Quote>(context, A, 'GET', `/invoice/quotes/detail?number=${number}`);
    expect([read.data.status, read.data.invoices.map((made) => made.number)]).toEqual(['invoiced', [link.number]]);

    const again = await api<{ error: { code: string } }>(context, A, 'POST', '/invoice/quotes/convert', { number, ...TAX_DATA });
    expect([again.status, again.data.error.code], 'a quote is invoiced once').toEqual([409, 'invoice.quote_not_accepted']);
  } finally {
    await context.close();
  }
});

test('INVOICE-F47: a quote keeps the product, the service and the tax category of each item, and so does its invoice', async ({
  browser,
}) => {
  const context = await readyToInvoice(browser);
  try {
    const made = await api<Quote & { lines: Item[] }>(context, A, 'POST', '/invoice/quotes', {
      customer_name: CUSTOMER,
      lines: FROM_THE_CATALOG,
    });
    expect(made.status, JSON.stringify(made.data)).toBe(201);
    expect([kept(made.data.lines), made.data.total_amount]).toEqual([KEPT, 6420]);
    const { number } = made.data;

    expect((await api(context, A, 'POST', '/invoice/quotes/accept', { number })).status).toBe(200);
    const converted = await api<Quote>(context, A, 'POST', '/invoice/quotes/convert', { number, ...TAX_DATA });
    expect(converted.status, JSON.stringify(converted.data)).toBe(200);
    const [link] = converted.data.invoices;
    issuedIds.add(link.id);

    const invoice = await api<{ lines: Item[]; tax_breakdown: { qualification: string; exempt_reason: string; base: number }[] }>(
      context,
      A,
      'GET',
      `/invoice/invoices/detail?number=${link.number}`,
    );
    expect(kept(invoice.data.lines)).toEqual(KEPT);
    const exempt = invoice.data.tax_breakdown.filter((entry) => entry.qualification === 'exempt');
    expect(exempt.map((entry) => [entry.exempt_reason, entry.base])).toEqual([['E1', 4000]]);
  } finally {
    await context.close();
  }
});
