// «Send by email» of an invoice (INVOICE-F26) in Chrome: from ERPlora's address it only goes to a person of the business,
// whoever sends it by default, never to an address typed freely (the server refuses one); what it sends is told on the
// page by itself, and it can be sent again to another person.
import { expect, type Locator, type Page, test } from '@playwright/test';

import { api } from './hub-api';
import { hostPage, login, signedInSpanish } from './login';
import { shown, THREE_SIZES } from './page-on-view';
import { A } from './stack';
import { settled } from './still';
import { cutLabels } from './field-labels';
import { capture } from './captures';
import { cleanInvoices, deleteQuotes, flowShots, issueByHand, openDialog, openInvoice, readyToInvoice } from './invoice-helpers';
import { pick } from './inventory-helpers';
import { pressBarAction } from './topbar';
import { stamp } from './sale-helpers';
import { EMPLOYEE, OWNER } from './saas-sign-in';

const CUSTOMER = `e2e Correo ${stamp()}`;
const ADDRESS = 'ana.lopez@example.com';
let invoice: { id: string; number: string };
let quote: { id: string; number: string };

test.beforeAll(async ({ browser }) => {
  // The employee enters once, so that they are one more person of the business to choose.
  const employee = await hostPage(browser, A, { credentials: EMPLOYEE });
  await employee.context.close();
  const context = await readyToInvoice(browser);
  const card = await api<{ id: string }>(context, A, 'POST', '/customer/customers', { name: CUSTOMER, email: ADDRESS });
  expect(card.status, JSON.stringify(card.data)).toBe(201);
  invoice = await issueByHand(context, {
    customer_id: card.data.id,
    customer_name: CUSTOMER,
    customer_tax_id: 'B12345674',
    customer_address: 'Calle Luna 3',
    lines: [{ description: 'Consultoría', quantity: '1', unit_price: 10000, tax_rate: '21' }],
  });
  const made = await api<{ id: string; number: string }>(context, A, 'POST', '/invoice/quotes', {
    customer_id: card.data.id,
    customer_name: CUSTOMER,
    lines: [{ description: 'Reforma', quantity: '1', unit_price: 20000, tax_rate: '21' }],
  });
  expect(made.status, JSON.stringify(made.data)).toBe(201);
  quote = made.data;
  await context.close();
});

test.afterAll(() => {
  deleteQuotes(`select id from invoice_quote where customer_name = '${CUSTOMER}'`);
  cleanInvoices();
});

const open = (page: Page): Promise<void> => openInvoice(page, invoice);

async function windowOf(page: Page): Promise<Locator> {
  await pressBarAction(page, 'invoice-document-email');
  const dialog = openDialog(page, 'invoice-email');
  await expect(dialog).toBeVisible();
  return dialog;
}

const recipient = (dialog: Locator): Locator => dialog.locator('ion-select[data-testid=invoice-email-to]');
const told = (page: Page): Locator => shown(page).locator('[data-testid=invoice-document-emailed]');

test('it goes to whoever sends it, chosen among the people of the business and never typed, and the page says to whom and when', async ({ page }) => {
  await login(page, A, '/invoice/invoices');
  await open(page);
  const dialog = await windowOf(page);
  await expect(recipient(dialog)).toHaveJSProperty('value', OWNER.email);
  await expect(dialog.locator('ion-input[data-testid=invoice-email-to]')).toHaveCount(0);
  await expect(dialog).toContainText(`Invoice ${invoice.number} goes attached as a PDF to the person of the business you choose`);

  await dialog.locator('[data-testid=invoice-email-submit]').click();

  await expect(dialog).toBeHidden();
  await expect(told(page)).toHaveText([new RegExp(`^\\s*Sent to ${OWNER.email} on .*\\d{4}`)]);
  await expect(shown(page).locator('[data-testid=invoice-document-email-failed]')).toHaveCount(0);
  await flowShots(page, 'F26', async (shot) => {
    await expect(told(shot).first()).toBeVisible();
  });
});

test('it can be sent again to another person of the business', async ({ page }) => {
  await login(page, A, '/invoice/invoices');
  await open(page);
  const dialog = await windowOf(page);
  await pick(page, recipient(dialog), EMPLOYEE.email);
  await dialog.locator('[data-testid=invoice-email-submit]').click();

  await expect(dialog).toBeHidden();
  await expect(told(page).first()).toContainText(`Sent to ${EMPLOYEE.email}`);
  await expect(told(page)).toHaveCount(2);
});

test('the server refuses an address typed freely, outside the business, and nothing is sent', async ({ page, context }) => {
  await login(page, A, '/invoice/invoices');
  const refused = await api<{ error: { fields: Record<string, string> } }>(context, A, 'POST', '/invoice/emails/send', {
    invoice_id: invoice.id,
    to: ADDRESS,
  });
  expect(refused.status).toBe(422);
  expect(refused.data.error.fields).toEqual({
    to: "From ERPlora's address the email only goes to someone of the business, who forwards it.",
  });
  const emails = await api<{ emails: { to: string }[] }>(context, A, 'GET', `/invoice/emails?invoice_id=${invoice.id}`);
  expect(emails.data.emails.map((email) => email.to)).not.toContain(ADDRESS);
});

for (const [label, width, height] of [['375', 375, 667], ['820', 820, 1180], ['1280', 1280, 720]] as const) {
  test(`in Spanish the window fits at ${label}px, with its label whole`, async ({ browser }) => {
    const { context, page } = await signedInSpanish(browser, { width, height }, '/invoice/invoices');
    await open(page);
    const dialog = await windowOf(page);
    await settled(page);
    await expect(dialog.locator('ion-title')).toHaveText('Enviar por correo');
    expect(await cutLabels(dialog)).toEqual([]);
    const submit = (await dialog.locator('[data-testid=invoice-email-submit]').boundingBox())!;
    expect(submit.y + submit.height).toBeLessThanOrEqual(height);
    expect(submit.x + submit.width).toBeLessThanOrEqual(width);
    await context.close();
  });
}

test('INVOICE-F34: a quote’s window only lets a person of the business be chosen, and the server refuses a free address', async ({ page, context }) => {
  await login(page, A, '/invoice/quotes');
  await page.goto(`${A}/invoice/quotes/${quote.id}`);
  await shown(page).locator('[data-testid=quote-sheet-email]').click();
  const dialog = openDialog(page, 'invoice-email');
  await expect(dialog).toBeVisible();
  const offered = await recipient(dialog)
    .locator('ion-select-option')
    .evaluateAll((options) => options.map((option) => (option as HTMLElement & { value: string }).value));
  expect(offered).toEqual(expect.arrayContaining([OWNER.email, EMPLOYEE.email]));
  expect(offered).not.toContain(ADDRESS);
  await expect(dialog.locator('ion-input[data-testid=invoice-email-to]')).toHaveCount(0);
  for (const size of THREE_SIZES) {
    await page.setViewportSize(size);
    await expect(dialog.locator('[data-testid=invoice-email-submit]')).toBeInViewport();
    await capture(page, `INVOICE-F34-SEND-TO-${size.label}`);
  }

  const refused = await api<{ error: { fields: Record<string, string> } }>(context, A, 'POST', '/invoice/quote_emails/send', {
    quote_id: quote.id,
    to: ADDRESS,
  });
  expect(refused.status).toBe(422);
  expect(Object.keys(refused.data.error.fields)).toEqual(['to']);

  await pick(page, recipient(dialog), EMPLOYEE.email);
  await dialog.locator('[data-testid=invoice-email-submit]').click();
  await expect(dialog).toBeHidden();
  const sent = await api<{ emails: { to: string }[] }>(context, A, 'GET', `/invoice/quote_emails?quote_id=${quote.id}`);
  expect(sent.data.emails.map((email) => email.to)).toEqual([EMPLOYEE.email]);
});
