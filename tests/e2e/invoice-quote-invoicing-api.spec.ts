// A quote's PDF and its invoice through the API of a running hub (apps/invoice/WORKBOOK.md): INVOICE-F33, the quote
// downloads as an A4 PDF named after it; INVOICE-F35, once accepted it is issued as a manual invoice with its lines,
// left invoiced and linked with it both ways, and a second conversion is refused. What the run makes is deleted: the
// quotes first, as they point at their invoices.
import { expect, test } from '@playwright/test';

import { A, api, psql } from './helpers';
import { cleanInvoices, issuedIds, readyToInvoice } from './invoice-helpers';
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
  invoice: Link | null;
}

test.afterAll(() => {
  const made = `select id from invoice_quote where customer_name like 'e2e Presupuesto factura %'`;
  psql(
    [
      `delete from invoice_invoiceemail where quote_id in (${made})`,
      `delete from invoice_quoteline where quote_id in (${made})`,
      `delete from invoice_quote where id in (${made})`,
    ].join('; '),
  );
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
    const link = converted.data.invoice as Link;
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
    expect([read.data.status, read.data.invoice?.number]).toEqual(['invoiced', link.number]);

    const again = await api<{ error: { code: string } }>(context, A, 'POST', '/invoice/quotes/convert', { number, ...TAX_DATA });
    expect([again.status, again.data.error.code], 'a quote is invoiced once').toEqual([409, 'invoice.quote_not_accepted']);
  } finally {
    await context.close();
  }
});
