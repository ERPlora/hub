// Invoicing in Chrome, by hand (apps/invoice/WORKBOOK.md), against the real Sales, Customers and Taxes:
//   - INVOICE-F21: without the issuer, Invoices paints no red notice of its own and the action center says once that
//     nothing can be invoiced; its «Set up your business details» opens the issuer page, a refused tax ID is said
//     under it until it is corrected, the owner saves it and the notice leaves the bell;
//   - INVOICE-F16: the manual invoice found in Invoices by its customer;
//   - INVOICE-F03, F38, F19, F08: a manual invoice written on its sheet (what an invoice needs said under its field,
//     the server's VAT and number), marked as paid, then rectified (R1, its reason): the original is cancelled and links
//     its rectifying one; the sheet in the three sizes, light and dark, and leaving it with something written asks;
//   - INVOICE-F05: the full invoice (F3) of a ticket, in the customer's name; the ticket links it;
//   - an employee issues and marks paid, but never sees «Rectify».
// What this file creates is deleted after it, and the hub's issuer and numbering are left as found.
import { expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import { login } from './login';
import { horizontalOverflow, shown } from './page-on-view';
import { psql } from './psql';
import { EMPLOYEE } from './saas-sign-in';
import { A } from './stack';
import { actionPanel, bellSays, bellTotal, closeActionCenter, featureNotice, noticeButton, noticeIn, openActionCenter } from './action-center';
import { cleanUp as cleanCustomers } from './customer-helpers';
import { cleanInventory, createProduct, type Product } from './inventory-helpers';
import {
  a4,
  cleanInvoices,
  deliver,
  ensureIssuer,
  fillCompanyInvoice,
  FLOW_VIEWPORTS,
  flowShots,
  invoiceOf,
  type InvoiceOut,
  issuedIds,
  issueSheet,
  issuerNow,
  type IssuerOut,
  openDialog,
  openManualInvoice,
  restoreIssuer,
  snapshotSeries,
} from './invoice-helpers';
import { chargeByApi, cleanSales, stamp } from './sale-helpers';
import { choose } from './task-helpers';
import { insideTheApp, pressBack } from './system-back-helpers';
import { toastSaying } from './toast-helpers';
import { askedQuestion, discardChanges, noQuestion } from './unsaved-back-helpers';

const RUN = stamp();
const ISSUER = {
  'legal-name': 'e2e Peluquería Ana SL',
  'tax-id': 'B12345674',
  address: 'Calle Mayor 1',
  'postal-code': '28001',
  city: 'Madrid',
  province: 'Madrid',
};
let original: IssuerOut;
let comb: Product;

test.beforeAll(async ({ browser }) => {
  const context = await browser.newContext({ baseURL: A });
  const page = await context.newPage();
  await login(page, A, '/invoice/invoices');
  snapshotSeries();
  original = await issuerNow(context);
  comb = await createProduct(context, { name: `E2E Comb ${RUN}`, sku: `E2E-INV-C-${RUN}`, price: 605, tax_category_key: 'product.generic' });
  await context.close();
});

test.afterAll(() => {
  try {
    cleanInvoices();
  } finally {
    cleanSales();
    cleanCustomers();
    cleanInventory();
  }
});

const CANNOT_INVOICE = 'You cannot issue invoices yet';
/** What a sheet asks before what was written on it is lost. */
const SHEET_QUESTION = /Discard changes\?/;
const LIST_READY = '[data-testid=invoice-list-row], [data-testid=invoice-list-empty]';

/** The action center opened afresh at the page's size, with «You cannot issue invoices yet» on top. */
async function blockingNoticeOpen(page: Page): Promise<Locator> {
  if (await actionPanel(page).isVisible()) await closeActionCenter(page);
  return featureNotice(page, CANNOT_INVOICE);
}

test('INVOICE-F21: without the issuer the action center says so once; its button opens the issuer, the owner saves it and the notice goes', async ({ page, context }) => {
  // No issuer: a configured one loses its address (the hub's own comes back after).
  if (original.configured) psql("update invoice_issuer set address = ''");
  try {
    await login(page, A, '/invoice/invoices');
    await expect(shown(page).locator(LIST_READY).first()).toBeVisible();
    // Invoices paints nothing of it: neither those words nor a red notice of its own.
    await expect(shown(page).getByText(CANNOT_INVOICE, { exact: true })).toHaveCount(0);
    await expect(shown(page).locator('[data-testid=invoice-issuer-notice], .inline-feedback[data-tone="danger"]')).toHaveCount(0);
    const total = await bellTotal(context);
    await flowShots(page, 'INVOICE-F21-notice', async (p) => {
      await blockingNoticeOpen(p);
    });
    const featured = await blockingNoticeOpen(page);
    await expect(featured.locator('.action-featured__body')).toContainText('No receipt or invoice can be issued until this is set up:');
    await expect(noticeIn(actionPanel(page), CANNOT_INVOICE)).toHaveCount(1);
    await noticeButton(featured, 'Set up your business details').click();
    await page.waitForURL(/\/invoice\/issuer$/);
    const form = shown(page);
    await expect(form.locator('[data-testid=invoice-issuer-missing]')).toBeVisible();
    // Saved with the required fields empty, each says it is required, and the message goes as it is written (hub#2523).
    const required = ['legal-name', 'tax-id', 'address'].map((hook) => form.locator(`[data-testid=invoice-issuer-${hook}]`));
    for (const field of required) await field.locator('input').fill('');
    await form.locator('[data-testid=invoice-issuer-city] input').fill('Sevilla');
    await form.locator('[data-testid=invoice-issuer-save]').click();
    for (const field of required) await expect(field.locator('.error-text')).toHaveText('This field is required.');
    await flowShots(page, 'INVOICE-F21-required', async (p) => {
      await expect(shown(p).locator('[data-testid=invoice-issuer-legal-name]')).toHaveClass(/ion-invalid/);
    });
    for (const [hook, value] of Object.entries(ISSUER)) await form.locator(`[data-testid=invoice-issuer-${hook}] input`).fill(value);
    for (const field of required) await expect(field).not.toHaveClass(/ion-invalid/);
    // A tax ID the server refuses is said under it, and goes as soon as it is corrected (hub#854).
    const taxId = form.locator('[data-testid=invoice-issuer-tax-id]');
    await taxId.locator('input').fill('B12345670');
    await form.locator('[data-testid=invoice-issuer-save]').click();
    await expect(taxId.locator('.error-text')).toHaveText('That tax ID is not valid.');
    await expect(taxId).toHaveClass(/ion-invalid/);
    await expect(form.locator('[data-testid=invoice-issuer-save-error]')).toHaveCount(0);
    await flowShots(page, 'INVOICE-F21-refused', async (p) => {
      await expect(shown(p).locator('[data-testid=invoice-issuer-tax-id]')).toHaveClass(/ion-invalid/);
    });
    await taxId.locator('input').fill(ISSUER['tax-id']);
    await expect(taxId).not.toHaveClass(/ion-invalid/);
    await expect(taxId.locator('.error-text')).toBeHidden();
    await form.locator('[data-testid=invoice-issuer-save]').click();
    await expect(form.locator('[data-testid=invoice-issuer-saved]')).toHaveText('Issuer saved.');
    await expect(form.locator('[data-testid=invoice-issuer-missing]')).toHaveCount(0);
    const saved = await issuerNow(context);
    expect([saved.configured, saved.legal_name, saved.tax_id, saved.address, saved.country]).toEqual([true, ISSUER['legal-name'], ISSUER['tax-id'], ISSUER.address, 'ES']);
    // The notice leaves the bell without a reload.
    await bellSays(page, total - 1);
    await expect(noticeIn(await openActionCenter(page), CANNOT_INVOICE)).toHaveCount(0);
    await closeActionCenter(page);
    await flowShots(page, 'INVOICE-F21', async (p) => {
      await expect(shown(p).locator('[data-testid=invoice-issuer-legal-name] input')).toHaveValue(ISSUER['legal-name']);
    });
  } finally {
    // The hub's own issuer back; with none before, the run's stays for the next tests and goes at the end.
    await restoreIssuer(context, original);
  }
});

test('INVOICE-F03, F38, F16, F19 and F08: a manual invoice is written on its sheet, issued, marked as paid and rectified @smoke', async ({ page, context }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, A, '/invoice/invoices');
  await ensureIssuer(context);
  const customer = `e2e Cliente ${RUN}`;

  // «+» opens the sheet of a new invoice: the recipient, an item WITHOUT VAT at the territory's rate, a section above it;
  // the sheet adds up as it is typed, and the server numbers and computes it when it is issued.
  await shown(page).locator('[data-testid=invoice-list-add]').click();
  await page.waitForURL(/\/invoice\/invoices\/new$/);
  const sheet = shown(page);
  await expect(sheet.locator('[data-testid=sheet-heading]')).toHaveText('Invoice');
  await expect(sheet.locator('[data-testid=sheet-number]')).toHaveText('—');
  await sheet.locator('[data-testid=invoice-recipient-name] input').fill(customer);
  await sheet.locator('[data-testid=invoice-recipient-address] input').fill('Calle Sol 5, 28013 Madrid');
  await sheet.locator('[data-testid=sheet-row-1-description]').fill(`e2e Consulting ${RUN}`);
  await sheet.locator('[data-testid=sheet-row-1-qty]').fill('2');
  await sheet.locator('[data-testid=sheet-row-1-price]').fill('50');
  await expect(sheet.locator('[data-testid=sheet-row-1-rate]')).toHaveValue('21');
  await sheet.locator('[data-testid=sheet-add-section]').click();
  await sheet.locator('[data-testid=sheet-row-2-description]').fill('e2e Training');
  await sheet.locator('[data-testid=sheet-row-2-more]').click();
  await page.locator('[data-testid=sheet-row-2-menu-up]').last().click();
  await expect(sheet.locator('.sheet-row:not(.sheet-row--head)')).toHaveClass([/--section/, /--item/]);
  await expect(sheet.locator('[data-testid=sheet-totals-total]')).toContainText(/121[.,]00/);

  // An invoice needs the customer's tax ID: said under it before anything is sent.
  const taxId = sheet.locator('[data-testid=invoice-recipient-tax-id]');
  const notice = sheet.locator('[data-testid=invoice-sheet-failure]');
  await sheet.locator('[data-testid=invoice-sheet-issue]').click();
  await expect(notice).toContainText('Some parts of the invoice are not complete yet.');
  await expect(taxId.locator('.error-text')).toHaveText('An invoice needs the customer’s tax ID.');
  // hub#461: a wrong tax ID is refused under its field; correcting it takes both the message and the notice away.
  await taxId.locator('input').fill('12345678A');
  await expect(notice).toBeHidden();
  await sheet.locator('[data-testid=invoice-sheet-issue]').click();
  await expect(taxId).toHaveClass(/ion-invalid/);
  await expect(notice).toBeVisible();
  await expect(page).toHaveURL(/\/invoice\/invoices\/new$/);
  await taxId.locator('input').fill('12345678Z');
  await expect(taxId).not.toHaveClass(/ion-invalid/);
  await expect(notice).toBeHidden();
  await flowShots(page, 'INVOICE-F03', async (p) => {
    await expect(shown(p).locator('[data-testid=invoice-sheet-paper]')).toBeVisible();
  });

  const id = await issueSheet(page);
  const invoice = await invoiceOf(context, id);
  expect([invoice.invoice_type, invoice.status, invoice.total_amount, invoice.customer_name]).toEqual(['F1', 'issued', 12100, customer]);
  const rows = (invoice as unknown as { lines: { kind: string; description: string }[] }).lines;
  expect(rows.map((row) => [row.kind, row.description])).toEqual([['section', 'e2e Training'], ['item', `e2e Consulting ${RUN}`]]);
  await expect(toastSaying(page, `Invoice ${invoice.number} issued`)).toBeVisible();

  // The list paints it by itself: found by its customer, «Issued», 121.00.
  await page.goto(`${A}/invoice/invoices`);
  await shown(page).locator('[data-testid=invoice-list-search] input').fill(customer);
  const row = shown(page).locator('[data-testid=invoice-list-row]', { hasText: invoice.number }).first();
  await expect(row).toContainText(/121[.,]00/);
  await expect(row.locator('[data-testid=invoice-list-status]')).toHaveText('Issued');
  await flowShots(page, 'INVOICE-F16', async (p) => {
    await expect(shown(p).locator('[data-testid=invoice-list-row]', { hasText: invoice.number }).first()).toBeVisible();
  });

  // Its A4: 100.00 + 21 % VAT 21.00 = 121.00; «Mark as paid», asked first.
  await row.click();
  await page.waitForURL(new RegExp(`/invoice/invoices/${invoice.id}$`));
  const detail = shown(page);
  const summary = a4(page).locator('.summary');
  for (const figure of [/Tax base\s*€100[.,]00/, /VAT 21%.*€21[.,]00/, /TOTAL\s*€121[.,]00/]) await expect(summary).toContainText(figure);
  await detail.locator('[data-testid=invoice-document-mark-paid]').click();
  const confirm = page.locator('ion-modal').filter({ hasText: `Mark ${invoice.number} as paid?` }).last();
  await flowShots(page, 'INVOICE-F19', async () => {
    await expect(confirm).toBeVisible();
  });
  await confirm.locator('.ep-form-modal__submit').click();
  await expect(confirm).toBeHidden();
  await expect(detail.locator('[data-testid=invoice-document-status]')).toHaveText('Paid');
  await expect(detail.locator('[data-testid=invoice-document-paid-at]')).toBeVisible();
  await expect(detail.locator('[data-testid=invoice-document-mark-paid]')).toHaveCount(0);

  // «Rectify»: R1 by default, its reason; the result in the same window, the original cancelled.
  await detail.locator('[data-testid=invoice-document-rectify]').click();
  const rectify = openDialog(page, 'invoice-rectify');
  await expect(rectify).toBeVisible();
  await expect(rectify.locator('[data-testid=invoice-rectify-note]')).toBeVisible();
  // Without a reason it says so under it, and typing one takes it away without pressing again (hub#3322).
  const reason = rectify.locator('[data-testid=invoice-rectify-reason]');
  await rectify.locator('[data-testid=invoice-rectify-submit]').click();
  await expect(reason).toHaveClass(/ion-invalid/);
  await reason.locator('textarea').fill(`e2e wrong amount ${RUN}`);
  await expect(reason).not.toHaveClass(/ion-invalid/);
  await rectify.locator('[data-testid=invoice-rectify-submit]').click();
  await expect(rectify.locator('[data-testid=invoice-rectify-done]')).toContainText(`${invoice.number} is cancelled`);
  await flowShots(page, 'INVOICE-F08', async (p) => {
    await expect(openDialog(p, 'invoice-rectify').locator('[data-testid=invoice-rectify-done]')).toBeVisible();
  });
  await rectify.locator('[data-testid=invoice-rectify-close-result]').click();
  await expect(rectify).toBeHidden();
  await expect(detail.locator('[data-testid=invoice-document-status]')).toHaveText('Cancelled');

  const after = await invoiceOf(context, invoice.id);
  const rectifying = after.rectifications[0];
  issuedIds.add(rectifying.id);
  const rectified = await invoiceOf(context, rectifying.id);
  expect([after.status, rectified.invoice_type, rectified.total_amount, rectified.rectifies?.number]).toEqual(['cancelled', 'R1', -12100, invoice.number]);
  await expect(detail.locator('[data-testid=invoice-document-rectifications-link]')).toHaveText(rectifying.number);
  await flowShots(page, 'INVOICE-F08-cancelled', async (p) => {
    await expect(shown(p).locator('[data-testid=invoice-document-status]')).toHaveText('Cancelled');
  });
});

test('INVOICE-F38: the sheet of a new invoice fits the three sizes and follows the theme, light and dark', async ({ page, context }) => {
  const sheet = await openManualInvoice(page);
  await ensureIssuer(context);
  await fillCompanyInvoice(sheet, `e2e Hoja ${RUN}`, `e2e Consulting ${RUN}`);
  await sheet.locator('[data-testid=sheet-contact]').fill('Ana Pérez');
  await sheet.locator('[data-testid=sheet-insert-after-start]').click();
  await page.locator('[data-testid=sheet-insert-after-start-menu-text]').last().click();
  await sheet.locator('[data-testid=sheet-block-2-title]').fill('Scope');
  await sheet.locator('[data-testid=sheet-block-2-body]').fill('Two days of training at the customer’s premises.');
  await choose(page, sheet.locator('[data-testid=invoice-create-withholding]'), '15%');
  await expect(sheet.locator('[data-testid=sheet-totals-payable]')).toContainText(/106[.,]00/);
  for (const scheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    for (const size of FLOW_VIEWPORTS) {
      await page.setViewportSize({ width: size.width, height: size.height });
      await expect(page.locator('html')).toHaveClass(scheme === 'dark' ? /ion-palette-dark/ : /^(?!.*ion-palette-dark)/);
      expect(await horizontalOverflow(page), `the sheet fits at ${size.label}`).toBeLessThanOrEqual(0);
      await capture(page, `APP-INVOICE-F38-${scheme}-${size.label}`);
      await shown(page).locator('ion-content').evaluate((content) => (content as HTMLElement & { scrollToBottom: (ms: number) => Promise<void> }).scrollToBottom(0));
      await capture(page, `APP-INVOICE-F38-${scheme}-${size.label}-foot`);
      await shown(page).locator('ion-content').evaluate((content) => (content as HTMLElement & { scrollToTop: (ms: number) => Promise<void> }).scrollToTop(0));
    }
  }
  if (process.env.E2E_SAVE_STORAGE_STATE) await context.storageState({ path: process.env.E2E_SAVE_STORAGE_STATE });
});

test('INVOICE-F38: leaving the sheet with something written asks first, by the bar’s Back and by the device’s', async ({ page }) => {
  await insideTheApp(page);
  await openManualInvoice(page);
  // As it opened, with the series it picks and the territory's rate, it leaves at once.
  await shown(page).locator('[data-testid=topbar-back]').click();
  await page.waitForURL(/\/invoice\/invoices$/);
  await noQuestion(page);
  for (const size of FLOW_VIEWPORTS) {
    await page.setViewportSize({ width: size.width, height: size.height });
    await shown(page).locator('[data-testid=invoice-list-add]').click();
    await page.waitForURL(/\/invoice\/invoices\/new$/);
    await shown(page).locator('[data-testid=sheet-contact]').fill('Ana Pérez');
    const asked = await askedQuestion(page, () => shown(page).locator('[data-testid=topbar-back]').click(), 'the bar’s Back', SHEET_QUESTION);
    await expect(asked).toContainText('What you changed on this screen has not been saved.');
    await capture(page, `APP-INVOICE-F38-unsaved-${size.label}`);
    await asked.locator('.ep-form-modal__cancel').click();
    await expect(asked).toBeHidden();
    await expect(shown(page).locator('[data-testid=sheet-contact]')).toHaveValue('Ana Pérez');
    await discardChanges(page, () => pressBack(page), SHEET_QUESTION);
    await page.waitForURL(/\/invoice\/invoices$/);
  }
});

test('INVOICE-F05: the customer asks for the full invoice of their ticket, an F3 in their name', async ({ page, context }) => {
  await page.setViewportSize({ width: 1280, height: 860 });
  await login(page, A, '/invoice/invoices');
  await ensureIssuer(context);
  const sale = await chargeByApi(context, { lines: [{ product: comb.sku }], payments: [{ method: 'card' }] });
  const ticket = await deliver(context, 'sale.sale.completed', sale.id);
  expect([ticket.invoice_type, ticket.total_amount]).toEqual(['F2', 605]);

  await page.goto(`${A}/invoice/invoices/${ticket.id}`);
  const detail = shown(page);
  // A ticket of a sale: its A4 is a copy (the original was the till's paper).
  await expect(a4(page).locator('.doc')).toContainText(/Simplified invoice\s*Copy\s*F2/);
  await detail.locator('[data-testid=invoice-document-substitute]').click();
  const dialog = openDialog(page, 'invoice-substitute');
  await expect(dialog.locator('[data-testid=invoice-substitute-intro]')).toBeVisible();
  await dialog.locator('[data-testid=invoice-recipient-name] input').fill(`e2e Talleres F3 ${RUN}`);
  await dialog.locator('[data-testid=invoice-recipient-address] input').fill('Calle Luna 3, Madrid');

  // hub#461: a wrong NIF says what to do on top and why under the field, and both go when it is corrected.
  const taxId = dialog.locator('[data-testid=invoice-recipient-tax-id]');
  const notice = dialog.locator('[data-testid=invoice-substitute-error]');
  await taxId.locator('input').fill('B12345678');
  await dialog.locator('[data-testid=invoice-substitute-submit]').click();
  await expect(notice).toContainText('Check the highlighted details.');
  await expect(taxId).toContainText('That tax ID is not valid.');
  await flowShots(page, 'INVOICE-F05-refused', async (p) => {
    await expect(openDialog(p, 'invoice-substitute').locator('[data-testid=invoice-substitute-error]')).toBeVisible();
  });
  await taxId.locator('input').fill('B12345674');
  await expect(notice).toBeHidden();
  await expect(taxId).not.toContainText('That tax ID is not valid.');

  await flowShots(page, 'INVOICE-F05', async (p) => {
    await expect(openDialog(p, 'invoice-substitute')).toBeVisible();
  });
  await dialog.locator('[data-testid=invoice-substitute-submit]').click();
  await expect(dialog).toBeHidden();

  // The F3 opens: same figures, the customer's name, the ticket it replaces.
  const replaced = await invoiceOf(context, ticket.id);
  const full = replaced.substituted_by!;
  issuedIds.add(full.id);
  await page.waitForURL(new RegExp(`/invoice/invoices/${full.id}$`));
  const f3 = shown(page);
  await expect(a4(page).locator('.doc')).toContainText(/Invoice\s*F3/);
  await expect(a4(page).locator('.bill-to .name')).toHaveText(`e2e Talleres F3 ${RUN}`);
  await expect(a4(page).locator('.summary .grand')).toContainText(/6[.,]05/);
  await expect(f3.locator('[data-testid=invoice-document-substitutes-link]')).toHaveText(ticket.number);
  await flowShots(page, 'INVOICE-F05-f3', async (p) => {
    await expect(shown(p).locator('[data-testid=invoice-document-substitutes-link]')).toBeVisible();
  });
});

test('INVOICE-F03 and F19 as an employee: issues and marks paid, never rectifies', async ({ page, context }) => {
  await page.setViewportSize({ width: 1280, height: 860 });
  await login(page, A, '/invoice/invoices', EMPLOYEE);
  const created = await api<InvoiceOut>(context, A, 'POST', '/invoice/invoices', {
    customer_name: `e2e Empleado ${RUN}`,
    customer_tax_id: '12345678Z',
    customer_address: 'Calle Sol 5, Madrid',
    lines: [{ description: `e2e Cut ${RUN}`, quantity: '1', unit_price: 1000, tax_rate: '21' }],
  });
  expect(created.status, `an employee issues: ${JSON.stringify(created.data)}`).toBe(201);
  issuedIds.add(created.data.id);

  await page.goto(`${A}/invoice/invoices/${created.data.id}`);
  const detail = shown(page);
  await expect(a4(page)).toContainText(created.data.number);
  await expect(detail.locator('[data-testid=invoice-document-mark-paid]')).toBeVisible();
  await expect(detail.locator('[data-testid=invoice-document-rectify]')).toHaveCount(0);
  const refused = await api<{ error: { code: string } }>(context, A, 'POST', '/invoice/invoices/rectify', { invoice_id: created.data.id, reason: 'e2e no' });
  expect([refused.status, refused.data.error.code]).toEqual([403, 'permission_denied']);
  await flowShots(page, 'INVOICE-F19-employee', async (p) => {
    await expect(a4(p)).toContainText(created.data.number);
  });
});
