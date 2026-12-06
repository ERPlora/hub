// The A4 of an invoice and of an answered quote shows the logo and the colour of the business's template (INVOICE-F39),
// framed by its screen and in the PDF: a wide, a square and a very tall logo, whole, in their shape and over nothing, at
// the three sizes. What it makes is deleted after.
// flow: INVOICE-F17, INVOICE-F18, INVOICE-F31, INVOICE-F33, INVOICE-F39
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import { login } from './login';
import { horizontalOverflow, THREE_SIZES } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import { a4, cleanInvoices, issueByHand, openInvoice, readyToInvoice, uploadTemplateLogo } from './invoice-helpers';
import { stamp } from './sale-helpers';

const RUN = stamp();
const CUSTOMER = `e2e Reformas Lema ${RUN}`;
const COLOR = '#aa3300';
const WORK = { description: 'Hours of work', quantity: '20', unit_price: 4000, tax_rate: '21' };
const SHAPES = [
  { label: 'wide', width: 900, height: 120 },
  { label: 'square', width: 300, height: 300 },
  { label: 'very-tall', width: 60, height: 600 },
];

let template: string;
let invoice: { id: string; number: string };
let quote: { id: string; number: string };

async function quoteAccepted(context: BrowserContext): Promise<{ id: string; number: string }> {
  const made = await api<{ id: string; number: string }>(context, A, 'POST', '/invoice/quotes', { customer_name: CUSTOMER, lines: [WORK] });
  expect(made.status).toBe(201);
  expect((await api(context, A, 'POST', '/invoice/quotes/accept', { number: made.data.number })).status).toBe(200);
  return made.data;
}

test.beforeAll(async ({ browser }) => {
  const context = await readyToInvoice(browser);
  const saved = await api<{ id: string }>(context, A, 'POST', '/invoice/templates', { name: `e2e Modelo ${RUN}`, color: COLOR, is_default: true });
  expect(saved.status).toBe(201);
  template = saved.data.id;
  invoice = await issueByHand(context, { customer_name: CUSTOMER, customer_tax_id: 'B12345674', customer_address: 'Calle Luna 3', lines: [WORK] });
  quote = await quoteAccepted(context);
  await context.close();
});

test.afterAll(() => {
  try {
    const made = `select id from invoice_quote where customer_name = '${CUSTOMER}'`;
    psql(`delete from invoice_quoteline where quote_id in (${made}); delete from invoice_quote where id in (${made})`);
    cleanInvoices();
  } finally {
    psql(`delete from invoice_documenttemplate where name like 'e2e Modelo %'`);
  }
});

/** On the A4, its logo is loaded, in its own shape, within the sheet and over nothing, and its title in the colour. */
async function showsItsLook(sheet: Locator, shape: { width: number; height: number }): Promise<void> {
  await expect(sheet.locator('.doc-title')).toHaveCSS('color', 'rgb(170, 51, 0)');
  await expect(sheet.locator('.summary .grand td.num')).toHaveCSS('color', 'rgb(170, 51, 0)');
  const logo = sheet.locator('img.logo');
  await expect.poll(() => logo.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true);
  const found = await logo.evaluate((image: HTMLImageElement) => {
    const box = image.getBoundingClientRect();
    const inside = image.closest('.sheet')!.getBoundingClientRect();
    const next = image.nextElementSibling!.getBoundingClientRect();
    const right = image.ownerDocument.querySelector('.doc-title')!.getBoundingClientRect();
    return {
      ratio: box.width / box.height,
      within: box.left >= inside.left && box.right <= inside.right && box.top >= inside.top,
      clear: box.bottom <= next.top + 0.5 && box.right <= right.left + 0.5,
    };
  });
  expect(found.ratio).toBeCloseTo(shape.width / shape.height, 0);
  expect([found.within, found.clear]).toEqual([true, true]);
}

async function open(page: Page, kind: 'invoice' | 'quote'): Promise<Locator> {
  if (kind === 'invoice') {
    await openInvoice(page, invoice);
    return a4(page);
  }
  await page.goto(`${A}/invoice/quotes/${quote.id}`);
  const sheet = a4(page, 'quote-sheet-document');
  await expect(sheet).toContainText(quote.number);
  return sheet;
}

for (const shape of SHAPES) {
  test(`INVOICE-F39: a ${shape.label} logo on the A4 of an invoice and of a quote, at the three sizes`, async ({ page }) => {
    await login(page, A, '/invoice/invoices');
    await uploadTemplateLogo(page, template, shape);
    for (const size of THREE_SIZES) {
      await page.setViewportSize({ width: size.width, height: size.height });
      for (const kind of ['invoice', 'quote'] as const) {
        const sheet = await open(page, kind);
        await showsItsLook(sheet, shape);
        expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
        await capture(page, `APP-INVOICE-F39-a4-${kind}-${shape.label}-${size.label}`);
      }
    }
  });
}
