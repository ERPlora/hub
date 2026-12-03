// The manual invoice of a business with a tax territory (INVOICE-F03 with TAX-F11): the rate of a typed item is named
// by the tax of the business's territory and starts at its general rate. In the Canary Islands, with an IGIC 7 % rule
// on the generic goods, the sheet of a new invoice heads its rate «IGIC %» and proposes 7; the invoice is declared
// IGIC 7 % and its card names the column «IGIC %». On the peninsula it still says «VAT %» and proposes 21. The sheet is
// seen at 390×844, 834×1112 and 1440×900. What the run makes is deleted after it, and the business goes back to the
// whole country.
// flow: INVOICE-F03 — the manual invoice in the Canary Islands, Ceuta or Melilla
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { A, api, login, psql, shot, shown } from './helpers';
import { cleanInvoices, ensureIssuer, invoiceOf, issueSheet, snapshotSeries } from './invoice-helpers';
import { stamp } from './sale-helpers';
import { createRule, FLOW_VIEWPORTS, horizontalOverflow } from './tax-helpers';

const RUN = stamp();
/** The Canary rule of the generic goods this run plants (the catalogue ships none: TAX-F11). */
const CANARY_GENERIC = "region_code = 'ES-CN' and category_id in (select id from tax_taxcategory where key = 'product.generic')";

interface Breakdown {
  tax: string;
  rate: string;
}

/** The business's tax territory, as Taxes → Settings keeps it ('' = the whole country). */
async function territory(context: BrowserContext, region: string): Promise<void> {
  const res = await api(context, A, 'POST', '/tax/settings', { region_code: region || null });
  expect(res.status, `territory ${region || 'whole country'}`).toBe(200);
}

/** The business back to the whole country, and the run's Canary rule gone: the other specs sell at the VAT. */
function wholeCountry(): void {
  psql(["update tax_taxsettings set region_code = ''", `delete from tax_taxrule where ${CANARY_GENERIC}`].join('; '));
}

test.beforeAll(async ({ browser }) => {
  snapshotSeries();
  wholeCountry();
  const context = await browser.newContext({ baseURL: A });
  const page = await context.newPage();
  await login(page, A, '/invoice/invoices');
  await ensureIssuer(context);
  await createRule(context, { country_code: 'ES', region_code: 'ES-CN', tax_category_key: 'product.generic', rate_pct: 7, tax_type: 'igic' });
  await context.close();
});

test.afterAll(() => {
  try {
    cleanInvoices();
  } finally {
    wholeCountry();
  }
});

/** The sheet of a new manual invoice, opened from the list. */
async function newInvoice(page: Page): Promise<Locator> {
  await page.goto('/invoice/invoices');
  await shown(page).locator('[data-testid=invoice-list-add]').click();
  await page.waitForURL(/\/invoice\/invoices\/new$/);
  const sheet = shown(page);
  await expect(sheet.locator('[data-testid=invoice-sheet-paper]')).toBeVisible();
  return sheet;
}

/** The heading of the sheet's rate column. */
const rateHeading = (sheet: Locator): Locator => sheet.locator('.sheet-row--head .sheet-row__rate');

test('INVOICE-F03 in the Canary Islands: the rate is «IGIC %», starts at 7 and the invoice declares IGIC', async ({ page, context }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, A, '/invoice/invoices');
  await territory(context, 'ES-CN');
  const customer = `e2e Cliente Canarias ${RUN}`;

  const sheet = await newInvoice(page);
  await expect(rateHeading(sheet)).toHaveText('IGIC %');
  await expect(sheet.locator('[data-testid=sheet-row-1-rate]')).toHaveValue('7');
  // «Item» starts the new one at the same rate; «⋮ › Remove» takes it away again.
  await sheet.locator('[data-testid=sheet-add-item]').click();
  await expect(sheet.locator('[data-testid=sheet-row-2-rate]')).toHaveValue('7');
  await sheet.locator('[data-testid=sheet-row-2-more]').click();
  await page.locator('[data-testid=sheet-row-2-menu-remove]').last().click();
  await expect(sheet.locator('[data-testid=sheet-row-2]')).toHaveCount(0);

  await sheet.locator('[data-testid=invoice-recipient-name] input').fill(customer);
  await sheet.locator('[data-testid=invoice-recipient-tax-id] input').fill('12345678Z');
  await sheet.locator('[data-testid=invoice-recipient-address] input').fill('Calle Triana 5, 35002 Las Palmas');
  await sheet.locator('[data-testid=sheet-row-1-description]').fill(`e2e Asesoría ${RUN}`);
  await sheet.locator('[data-testid=sheet-row-1-price]').fill('100');

  for (const vp of FLOW_VIEWPORTS) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await sheet.locator('[data-testid=sheet-row-1-rate]').scrollIntoViewIfNeeded();
    await expect(sheet.locator('[data-testid=sheet-row-1-rate]')).toHaveValue('7');
    await expect.poll(() => horizontalOverflow(page), `sheet at ${vp.label}: sideways scroll`).toBeLessThanOrEqual(1);
    await page.screenshot({ path: shot(`FIX-INVOICE-MANUAL-TAX-LABEL-REGION-${vp.label}`) });
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(rateHeading(sheet)).toHaveText('IGIC %');

  // Server-side evidence: 100.00 + IGIC 7 % = 107.00, declared as IGIC.
  const invoice = await invoiceOf(context, await issueSheet(page));
  expect(invoice.customer_name).toBe(customer);
  const breakdown = (invoice as unknown as { tax_breakdown: Breakdown[] }).tax_breakdown;
  expect([invoice.total_amount, breakdown.map((entry) => [entry.tax, entry.rate])]).toEqual([10700, [['igic', '7.00']]]);

  // Its card names the rate column by the tax it declares, and the breakdown says IGIC 7 %.
  const detail = shown(page);
  await expect(detail.locator('[data-testid=invoice-detail-lines] th').nth(4)).toHaveText('IGIC %');
  await expect(detail.locator('[data-testid=invoice-detail-tax-label]').first()).toContainText('IGIC 7');
  await expect(detail.locator('[data-testid=invoice-detail-total]')).toContainText(/107[.,]00/);
});

test('INVOICE-F03 on the peninsula: the rate is still «VAT %» and starts at 21', async ({ page, context }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, A, '/invoice/invoices');
  await territory(context, '');

  const sheet = await newInvoice(page);
  await expect(rateHeading(sheet)).toHaveText('VAT %');
  await expect(sheet.locator('[data-testid=sheet-row-1-rate]')).toHaveValue('21');
  await shown(page).locator('[data-testid=topbar-back]').click();
  await page.waitForURL(/\/invoice\/invoices$/);
});
