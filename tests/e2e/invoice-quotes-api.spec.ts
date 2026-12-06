// Quotes through the API of a running hub (apps/invoice/WORKBOOK.md): INVOICE-F28, the owner makes a quote that is born a
// draft with its PRE number and no invoice number; INVOICE-F29, they change it while it is a draft; INVOICE-F30, they mark it accepted
// and a late change is refused; INVOICE-F31, it is listed and read by its number. FLOW-F11: an automation that starts
// when a quote is accepted names the data it brings in the screen's language. INVOICE-F39: a quote made while the business
// has a template for new documents is born with its blocks and footer note. What the run makes is deleted.
import { expect, test } from '@playwright/test';

import { newAutomationIn, whichDataOfATaskWhen } from './flow-helpers';
import { capture } from './captures';
import { api } from './hub-api';
import { login, saveSessionForTheSweep } from './login';
import { horizontalOverflow } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import { deleteQuotes } from './invoice-helpers';
import { stamp } from './sale-helpers';

const RUN = stamp();
const CUSTOMER = `e2e Presupuesto ${RUN}`;
const WORK = { description: 'Hours of work', quantity: '20', unit_price: 4000, tax_rate: '21' };

interface Quote {
  id: string;
  number: string;
  status: string;
  valid_until: string;
  total_amount: number;
  notes: string;
  blocks: { kind: string; title: string; body: string }[];
  template: { id: string; name: string } | null;
}

const TEMPLATES = { name: `e2e Modelo ${RUN}`, other: `e2e Modelo ${RUN} otro` };
const TERMS = { kind: 'text', title: 'Conditions', body: 'Valid for 30 days.' };

/** The three sizes the fleet's visual check looks at. */
const SIZES = [
  { label: '1440x900', width: 1440, height: 900 },
  { label: '820x1180', width: 820, height: 1180 },
  { label: '375x667', width: 375, height: 667 },
];
const LANGUAGES = [
  { code: 'es', happens: 'Pasa algo', quote: 'Presupuesto', number: 'Número' },
  { code: 'en', happens: 'Something happens', quote: 'Quote', number: 'Number' },
];

test.afterAll(() => {
  deleteQuotes(`select id from invoice_quote where customer_name like 'e2e Presupuesto %'`);
  psql(`delete from invoice_documenttemplate where name like 'e2e Modelo %'`);
});

test('INVOICE-F28–F31: a quote is made with its own number, changed while a draft, accepted and found', async ({ page }) => {
  await login(page, A, '/invoice/invoices');
  const context = page.context();
  const invoicesBefore = psql('select count(*) from invoice_invoice').trim();

  const made = await api<Quote>(context, A, 'POST', '/invoice/quotes', { customer_name: CUSTOMER, lines: [WORK] });
  expect(made.status).toBe(201);
  expect(made.data.number).toMatch(/^PRE-\d{4}-\d{6}$/);
  expect([made.data.status, made.data.total_amount]).toEqual(['draft', 96800]);
  expect(psql('select count(*) from invoice_invoice').trim(), 'a quote spends no invoice').toBe(invoicesBefore);

  const changed = await api<Quote>(context, A, 'POST', '/invoice/quotes/update', { number: made.data.number, valid_until: '2999-12-31' });
  expect([changed.status, changed.data.valid_until]).toEqual([200, '2999-12-31']);

  const accepted = await api<Quote>(context, A, 'POST', '/invoice/quotes/accept', { number: made.data.number });
  expect([accepted.status, accepted.data.status]).toEqual([200, 'accepted']);
  const late = await api<{ error: { code: string } }>(context, A, 'POST', '/invoice/quotes/update', { number: made.data.number, notes: 'e2e late' });
  expect([late.status, late.data.error.code]).toEqual([409, 'invoice.quote_not_pending']);

  const found = await api<{ rows: Quote[] }>(context, A, 'GET', `/invoice/quotes?search=${encodeURIComponent(CUSTOMER)}`);
  expect(found.data.rows.map((row) => [row.number, row.status])).toEqual([[made.data.number, 'accepted']]);
  const read = await api<Quote>(context, A, 'GET', `/invoice/quotes/detail?number=${made.data.number}`);
  expect(read.data.id).toBe(made.data.id);
});

test('INVOICE-F39: a quote is born from the template for new documents, and another template changes only its look', async ({ page }) => {
  await login(page, A, '/invoice/quotes');
  const context = page.context();
  const template = async (data: object) => (await api<{ id: string }>(context, A, 'POST', '/invoice/templates', data)).data.id;
  const chosen = await template({ name: TEMPLATES.name, is_default: true, blocks: [TERMS], notes: 'Thank you.' });
  const other = await template({ name: TEMPLATES.other, blocks: [], notes: 'Another note.' });

  const made = await api<Quote>(context, A, 'POST', '/invoice/quotes', { customer_name: CUSTOMER, lines: [WORK] });
  expect(made.status).toBe(201);
  expect(made.data.template).toEqual({ id: chosen, name: TEMPLATES.name });
  expect([made.data.notes, made.data.blocks]).toEqual(['Thank you.', [{ kind: 'lines', title: '', body: '' }, TERMS]]);

  const moved = await api<Quote>(context, A, 'POST', '/invoice/quotes/update', { number: made.data.number, template_id: other });
  expect([moved.data.template?.id, moved.data.notes, moved.data.blocks]).toEqual([other, made.data.notes, made.data.blocks]);

  const deleted = await api(context, A, 'POST', '/invoice/templates/delete', { template_id: other });
  expect(deleted.status).toBe(200);
  const read = await api<Quote>(context, A, 'GET', `/invoice/quotes/detail?number=${made.data.number}`);
  expect([read.data.template?.id, read.data.notes]).toEqual([chosen, 'Thank you.']);
});

test('FLOW-F11: an automation that starts when a quote is accepted names its data in the screen\'s language', async ({ browser }) => {
  const context = await browser.newContext({ baseURL: A, viewport: SIZES[0] });
  const page = await context.newPage();
  try {
    await login(page, A, '/');
    await saveSessionForTheSweep(context);
    for (const language of LANGUAGES) {
      await page.setViewportSize(SIZES[0]);
      await newAutomationIn(page, language.code);
      await whichDataOfATaskWhen(page, language.happens, 'invoice.quote.accepted');

      const quote = page.locator('[data-testid="flow-picker-input.quote_id"]');
      await expect(quote).toContainText(language.quote);
      await expect(page.locator('[data-testid="flow-picker-input.number"]')).toContainText(language.number);
      for (const size of SIZES) {
        await page.setViewportSize(size);
        await quote.scrollIntoViewIfNeeded();
        await expect(quote).toBeInViewport({ ratio: 1 });
        expect(await horizontalOverflow(page), `no sideways scroll at ${size.label}`).toBeLessThanOrEqual(0);
        await capture(page, `FLOW-F11-quote-accepted-${language.code}-${size.label}`);
      }
      await page.locator('[data-testid=flow-picker-close]').click();
    }
  } finally {
    await context.close();
  }
});
