// The page of a quote in Chrome (apps/invoice/WORKBOOK.md): INVOICE-F33, «Download PDF» saves the quote's A4 named after
// it; INVOICE-F34, «Send by email» proposes the email of the customer's card and the page says by itself to whom it went;
// INVOICE-F35, on the accepted quote, «Convert into invoice» opens with the tax details of the card, issues the invoice,
// whose page opens and names the quote, and the quote then says «Invoiced» with its invoice; with the card taken away,
// the invoice goes to the customer written and to no card. What the run makes is deleted: the quotes first, as they
// point at their invoices, then the invoices and the card.
import { expect, type Page, test } from '@playwright/test';

import { cleanUp as cleanCards, createCard } from './customer-helpers';
import { A, api, login, psql, shown } from './helpers';
import { cleanInvoices, flowShots, issuedIds, openDialog, readyToInvoice } from './invoice-helpers';
import { stamp } from './sale-helpers';

const RUN = stamp();
const CUSTOMER = `e2e Presupuesto acciones ${RUN}`;
const ADDRESS = 'reformas.lema@example.com';
const OTHER = `e2e Otra Empresa ${RUN}`;
const WORK = { description: 'Hours of work', quantity: '20', unit_price: 4000, tax_rate: '21' };
let quote: { id: string; number: string };
let second: { id: string; number: string };

test.beforeAll(async ({ browser }) => {
  const context = await readyToInvoice(browser);
  const card = await createCard(context, { name: CUSTOMER, email: ADDRESS, tax_id: 'B12345674', address: 'Calle Luna 3', postal_code: '28013', city: 'Madrid' });
  const accepted = async () => {
    const made = await api<{ id: string; number: string }>(context, A, 'POST', '/invoice/quotes', { customer_id: card.id, customer_name: CUSTOMER, lines: [WORK] });
    expect(made.status, JSON.stringify(made.data)).toBe(201);
    expect((await api(context, A, 'POST', '/invoice/quotes/accept', { quote_id: made.data.id })).status).toBe(200);
    return made.data;
  };
  quote = await accepted();
  second = await accepted();
  await context.close();
});

test.afterAll(() => {
  const made = `select id from invoice_quote where customer_name = '${CUSTOMER}'`;
  psql(
    [
      `delete from invoice_invoiceemail where quote_id in (${made})`,
      `delete from invoice_quoteline where quote_id in (${made})`,
      `delete from invoice_quote where id in (${made})`,
    ].join('; '),
  );
  cleanInvoices();
  cleanCards();
});

async function openQuote(page: Page, which = quote): Promise<void> {
  await page.goto(`${A}/invoice/quotes/${which.id}`);
  await expect(shown(page).locator('[data-testid=quote-detail-title]')).toContainText(which.number);
}

test('INVOICE-F33, F34 and F35: the quote downloads as a PDF, goes by email and becomes its invoice', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, A, '/invoice/quotes');
  await openQuote(page);
  const detail = shown(page);

  // INVOICE-F33: the PDF, named after the quote.
  const download = page.waitForEvent('download');
  await detail.locator('[data-testid=quote-detail-pdf]').click();
  const file = await download;
  expect(file.suggestedFilename()).toBe(`${quote.number}.pdf`);
  await flowShots(page, 'INVOICE-F33', async (p) => {
    await expect(shown(p).locator('[data-testid=quote-detail-pdf]')).toBeVisible();
  });

  // INVOICE-F34: the window proposes the card's email; the page says to whom it went.
  await detail.locator('[data-testid=quote-detail-email]').click();
  const mail = openDialog(page, 'invoice-email');
  await expect(mail.locator('[data-testid=invoice-email-to] input')).toHaveValue(ADDRESS);
  await expect(mail).toContainText(`Quote ${quote.number} goes attached as a PDF`);
  await mail.locator('[data-testid=invoice-email-submit]').click();
  await expect(mail).toBeHidden();
  await expect(detail.locator('[data-testid=quote-detail-emailed]')).toHaveText([new RegExp(`^\\s*Sent to ${ADDRESS} on .*\\d{4}`)]);
  await flowShots(page, 'INVOICE-F34', async (p) => {
    await expect(shown(p).locator('[data-testid=quote-detail-emailed]').first()).toBeVisible();
  });

  // INVOICE-F35: the window opens with the card's tax details; issued, the invoice's page opens and names the quote.
  await detail.locator('[data-testid=quote-detail-convert]').click();
  const convert = openDialog(page, 'quote-convert');
  await expect(convert.locator('[data-testid=invoice-recipient-tax-id] input')).toHaveValue('B12345674');
  await expect(convert.locator('[data-testid=invoice-recipient-address] input')).toHaveValue(/Calle Luna 3/);
  await expect(convert.locator('[data-testid=customer-search-trigger]')).toContainText(CUSTOMER);
  await flowShots(page, 'INVOICE-F35', async (p) => {
    await expect(openDialog(p, 'quote-convert')).toBeVisible();
  });
  await convert.locator('[data-testid=quote-convert-submit]').click();
  await expect(convert).toBeHidden();
  await page.waitForURL(/\/invoice\/invoices\/[0-9a-f-]+$/);
  issuedIds.add(page.url().split('/').at(-1) ?? '');
  const invoice = shown(page);
  await expect(invoice.locator('[data-testid=invoice-detail-quote-link]')).toHaveText(quote.number);
  const invoiceNumber = (await invoice.locator('[data-testid=invoice-detail-title]').innerText()).replace('Invoice ', '').trim();

  // Back on the quote: invoiced, with its invoice, and nothing more to convert.
  await invoice.locator('[data-testid=invoice-detail-quote-link]').click();
  await page.waitForURL(new RegExp(`/invoice/quotes/${quote.id}$`));
  const back = shown(page);
  await expect(back.locator('[data-testid=quote-detail-status]')).toHaveText('Invoiced');
  await expect(back.locator('[data-testid=quote-detail-invoice-link]')).toHaveText(invoiceNumber);
  await expect(back.locator('[data-testid=quote-detail-convert]')).toHaveCount(0);
});

test('INVOICE-F35: with the card taken away, the invoice goes to the customer written and to no card', async ({ page }) => {
  await login(page, A, '/invoice/quotes');
  await openQuote(page, second);
  await shown(page).locator('[data-testid=quote-detail-convert]').click();
  const convert = openDialog(page, 'quote-convert');
  await expect(convert.locator('[data-testid=invoice-recipient-tax-id] input')).toHaveValue('B12345674');
  await convert.locator('[data-testid=customer-search-trigger]').click();
  const search = page.locator('ion-modal[data-testid=customer-search-modal]');
  await search.locator('[data-testid=customer-search-remove]').click();
  await expect(search).toBeHidden();
  await convert.locator('[data-testid=invoice-recipient-name] input').fill(OTHER);
  await convert.locator('[data-testid=invoice-recipient-tax-id] input').fill('B76543214');
  await convert.locator('[data-testid=invoice-recipient-address] input').fill('Calle Mar 2');
  await convert.locator('[data-testid=quote-convert-submit]').click();
  await expect(convert).toBeHidden();
  await page.waitForURL(/\/invoice\/invoices\/[0-9a-f-]+$/);
  const id = page.url().split('/').at(-1) ?? '';
  issuedIds.add(id);
  const invoice = await api<{ customer_id: string | null; customer_name: string; customer_tax_id: string }>(page.context(), A, 'GET', `/invoice/invoices/detail?invoice_id=${id}`);
  expect(invoice.data).toMatchObject({ customer_id: null, customer_name: OTHER, customer_tax_id: 'B76543214' });
});
