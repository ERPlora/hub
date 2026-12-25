// A quote written with a role of the business's own that makes quotes and issues no invoices, as a sales rep's
// (apps/invoice/WORKBOOK.md, INVOICE-F36 and INVOICE-F47): its sheet starts an item at the general rate, is headed by
// the issuer with its tax details and takes items from the catalog, as with any other role. The owner makes the role
// from the employee's, without seeing nor issuing invoices, and gives it to the employee; each size is captured. What
// the run makes is undone after: the employee is back on the basic role, the role, the product and the apps turned on.
import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { uniqueName, usernameOf } from './business';
import { api } from './hub-api';
import { readyToInvoice, flowShots, issuerNow } from './invoice-helpers';
import { cleanInventory, createProduct, GENERIC, stamp } from './inventory-helpers';
import { login, saveSessionForTheSweep } from './login';
import { shown } from './page-on-view';
import { EMPLOYEE } from './saas-sign-in';
import { A } from './stack';

const RUN = stamp();
const PRODUCT = `E2E Comercial ${RUN}`;
const turnedOn: string[] = [];
let owner: BrowserContext | undefined;
let role = '';
let person = '';

async function ownerPosts(path: string, body: Record<string, unknown>): Promise<{ key?: string }> {
  const answer = await api<{ key?: string }>(owner as BrowserContext, A, 'POST', path, body);
  expect(answer.status, `${path} ${JSON.stringify(answer.data)}`).toBe(200);
  return answer.data;
}

test.beforeAll(async ({ browser }) => {
  owner = await readyToInvoice(browser);
  await turnOnMissing(owner, A, ['inventory'], turnedOn);
  await createProduct(owner, { name: PRODUCT, sku: `E2E-REP-${RUN}`, price: 1210, tax_category_key: GENERIC });
  role = (await ownerPosts('/roles', { based_on: 'hub_employee', name: uniqueName('e2e Comercial') })).key ?? '';
  await ownerPosts('/roles/update', { role, states: { 'invoice.view_invoice': 'off', 'invoice.add_invoice': 'off' } });
  const employee = await browser.newContext({ baseURL: A });
  await login(await employee.newPage(), A, '/invoice/quotes', EMPLOYEE);
  person = await usernameOf(employee);
  await employee.close();
  await ownerPosts('/roles/assign', { person, role });
});

test.afterAll(async () => {
  if (owner && person) await ownerPosts('/roles/assign', { person, role: 'hub_employee' });
  if (owner && role) await ownerPosts('/roles/delete', { role });
  cleanInventory();
  if (owner) await turnOffTurnedOn(owner, A, turnedOn);
  await owner?.close();
});

/** The search of the catalog open under the table, with the run's product found. */
async function found(page: Page): Promise<void> {
  const sheet = shown(page);
  if (!(await sheet.locator('[data-testid=sheet-catalog] input').count())) await sheet.locator('[data-testid=sheet-add-catalog]').click();
  await sheet.locator('[data-testid=sheet-catalog] input').fill(RUN);
  await sheet.locator('[data-testid=sheet-catalog]').scrollIntoViewIfNeeded();
  await expect(page.locator('[data-testid^="sheet-catalog-option-"]').filter({ hasText: PRODUCT })).toBeVisible();
}

test('INVOICE-F36: a sales rep who issues no invoices writes a quote at the general rate, under the issuer and with the catalog', async ({ page }) => {
  test.setTimeout(180_000);
  const issuer = await issuerNow(owner as BrowserContext);
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, A, '/invoice/quotes/new', EMPLOYEE);
  await saveSessionForTheSweep(page.context());
  const sheet = shown(page);
  await expect(sheet.locator('[data-testid=sheet-heading]')).toHaveText('Quote');

  await expect(sheet.locator('[data-testid=sheet-row-1-rate]')).toHaveValue('21');
  await expect(sheet.locator('[data-testid=sheet-issuer] strong')).toHaveText(issuer.legal_name);
  await expect(sheet.locator('[data-testid=sheet-issuer]')).toContainText(issuer.vat_number);
  await flowShots(page, 'F36-own-role-sheet', async (p) => {
    await expect(shown(p).locator('[data-testid=sheet-issuer]')).toBeInViewport();
  });

  await sheet.locator('[data-testid=sheet-add-catalog]').click();
  await found(page);
  await flowShots(page, 'F36-own-role-catalog', found);
});
