// Shared steps of the pricing specs (apps/pricing/WORKBOOK.md) against hub `a`, with the real Inventory and
// Customers apps (no doubles): what a spec creates is named «E2E Pricing …» (codes and SKUs E2EPF…), so
// `cleanPricing()` removes exactly that, in every app it touched, before and after the spec.
import { type BrowserContext, expect, type Locator, type Page } from '@playwright/test';

import { capture, shot } from './captures';
import { api } from './hub-api';
import { shown, THREE_SIZES as VIEWPORTS } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';

export const TAG = 'E2E Pricing';
export const CODE = 'E2EPF';

export { VIEWPORTS };
export const DESKTOP = { width: 1280, height: 860 };

/** A unique suffix for this run's data. */
export const stamp = (): string => Date.now().toString(36).toUpperCase();

/** Deletes what the pricing specs created (codes and SKUs `E2EPF…`, names «E2E Pricing …»). */
export function cleanPricing(): void {
  const products = `select id from inventory_product where sku like '${CODE}-%'`;
  const lists = `select id from pricing_pricelist where code like '${CODE}%'`;
  psql(
    [
      `delete from pricing_priceitem where price_list_id in (${lists}) or product_id in (${products})`,
      `delete from pricing_pricelist where code like '${CODE}%'`,
      `delete from pricing_discountrule where code like '${CODE}%'`,
      `delete from inventory_stockmovement where product_id in (${products})`,
      `delete from inventory_productcategory where product_id in (${products})`,
      `delete from inventory_product where sku like '${CODE}-%'`,
      `delete from customer_customergroup where name like '${TAG}%'`,
    ].join('; '),
  );
}

/** Calls the Hub's API as the page's user and checks the status. */
export async function post<T>(context: BrowserContext, path: string, body: unknown, status = 201): Promise<T> {
  const res = await api<T>(context, A, 'POST', path, body);
  expect(res.status, `${path} ${JSON.stringify(res.data)}`).toBe(status);
  return res.data;
}

/** An Inventory product, through Inventory's own API. */
export function createProduct(context: BrowserContext, name: string, sku: string, price: number): Promise<{ id: string }> {
  return post(context, '/inventory/products', { name, sku, price, tax_category_key: 'product.generic' });
}

/** A price list or a discount rule a spec made: its id, its code and its name. */
export interface Named {
  id: string;
  code: string;
  name: string;
}

/** A price list of this run (code `E2EPF<s><suffix>`, named «E2E Pricing <suffix> <s>»), through Price Lists' API. */
export async function newList(page: Page, s: string, suffix: string, fields: Record<string, unknown> = {}): Promise<Named> {
  const code = `${CODE}${s}${suffix}`;
  const name = `${TAG} ${suffix} ${s}`;
  const made = await post<{ id: string }>(page.context(), '/pricing/price_lists', { code, name, ...fields });
  return { id: made.id, code, name };
}

/** A discount rule of this run, named as `newList` names a list. */
export async function newRule(page: Page, s: string, suffix: string, fields: Record<string, unknown>): Promise<Named> {
  const code = `${CODE}${s}${suffix}`;
  const name = `${TAG} ${suffix} ${s}`;
  const made = await post<{ id: string }>(page.context(), '/pricing/rules', { code, name, ...fields });
  return { id: made.id, code, name };
}

/** Screenshots of the page shown at the three viewports (`APP-PRICING-<key>-<390|834|1440>`), then back. */
export async function shootFlow(page: Page, key: string, restore = DESKTOP): Promise<string[]> {
  const files: string[] = [];
  for (const viewport of VIEWPORTS) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    // The tables refit to their box: `capture` waits until the page is painted at this size.
    await capture(page, `APP-PRICING-${key}-${viewport.label}`);
    files.push(shot(`APP-PRICING-${key}-${viewport.label}`));
  }
  await page.setViewportSize(restore);
  return files;
}

/** Screenshots of a confirmation opened at each of the three viewports (`APP-PRICING-<key>-<390|834|1440>`),
 *  as a person opens it on that screen (a phone shows it as a card at the bottom): `open` opens it, its
 *  `-submit` must be in sight, then «Cancel» closes it. */
export async function shootConfirm(page: Page, key: string, testid: string, open: () => Promise<void>, restore = DESKTOP): Promise<string[]> {
  const files: string[] = [];
  const confirm = dialog(page, testid);
  for (const viewport of VIEWPORTS) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await open();
    await expect(page.locator(`[data-testid=${testid}-submit]`)).toBeInViewport();
    await capture(page, `APP-PRICING-${key}-${viewport.label}`);
    files.push(shot(`APP-PRICING-${key}-${viewport.label}`));
    await page.locator(`[data-testid=${testid}-cancel]`).click();
    await expect(confirm).toBeHidden();
  }
  await page.setViewportSize(restore);
  return files;
}

/** The dialog of a FormModal or a ConfirmDialog (Ionic moves it to ion-app). */
export const dialog = (page: Page, testid: string): Locator => page.locator(`ion-modal[data-testid=${testid}]`);

/** «Delete» in the bar of a price list's detail, or in its «⋮» where the bar folds its actions (a phone, a tablet upright),
 *  then confirmed. The bar has its actions, folded or not, once the list is on view. Price Lists, when the detail was
 *  opened from it, stays under it with a closed dialog of the same name: only the open one has its buttons. */
export async function deleteFromDetail(page: Page): Promise<void> {
  await expect(shown(page).locator('[data-testid=pricing-detail-summary]')).toBeVisible();
  const more = shown(page).locator('[data-testid=topbar-more]');
  if (await more.isVisible()) {
    await more.click();
    await page.locator('[data-testid=topbar-more-menu] [data-testid=pricing-detail-delete]').click();
  } else {
    await shown(page).locator('[data-testid=pricing-detail-delete]').click();
  }
  const submit = dialog(page, 'pricing-list-delete').locator('[data-testid=pricing-list-delete-submit]');
  await expect(submit).toBeVisible();
  await submit.click();
}

/** Types into an Ionic field of the open dialog. */
export async function fill(page: Page, testid: string, value: string): Promise<void> {
  const input = page.locator(`[data-testid=${testid}] input`).first();
  await input.fill(value);
  await input.blur();
}

/** The row of `table` that shows `text` in its table cells (not what waits under it). */
export const row = (page: Page, table: string, text: string): Locator =>
  shown(page).locator(`[data-testid=${table}-row]`, { hasText: text });

/** Waits for the first answer of `table`: a row or its empty state. */
export const ready = (page: Page, table: string): Promise<void> =>
  shown(page).locator(`[data-testid=${table}-empty], [data-testid=${table}-row]`).first().waitFor({ state: 'visible' });

/** Taps the «Discounts» tab of Price Lists, as a person does: the rules' table, alone, with the view in the address. */
export async function openDiscounts(page: Page): Promise<void> {
  await shown(page).getByTestId('pricing-view-rules').click();
  await expect(page).toHaveURL(/\/pricing\/lists\?view=rules$/);
  await ready(page, 'pricing-rules');
}

/** Narrows `table` to `text` with its search box. */
export async function search(page: Page, table: string, text: string): Promise<void> {
  await shown(page).locator(`[data-testid=${table}-search] input`).fill(text);
}

/** Picks the option of an `ion-select` (its popover) whose text is exactly `label`. */
export async function choose(page: Page, select: Locator, label: string): Promise<void> {
  const popover = page.locator('ion-popover.select-popover');
  await expect(popover).toHaveCount(0);
  await select.click();
  await popover.locator('ion-radio').filter({ hasText: new RegExp(`^\\s*${label}\\s*$`) }).click();
  await expect(popover).toHaveCount(0);
}

/** Shows `label` of the status filter behind the table's funnel (Active, Inactive or All). */
export async function filterStatus(page: Page, table: string, label: 'Active' | 'Inactive' | 'All'): Promise<void> {
  const panel = shown(page).getByTestId(`${table}-filters-panel`);
  await shown(page).getByTestId(`${table}-filters-toggle`).click();
  await expect(panel).toBeVisible();
  await choose(page, panel.getByTestId(`${table}-filter-status`), label);
  await panel.getByTestId(`${table}-filters-apply`).click();
  await expect(panel).toBeHidden();
}

/** Picks the option of a `Combo` whose text holds `text`, searching it by `query`. Only a search the Combo
 *  itself says failed (its `-error` state: runserver restarting because another session saved a `.py`
 *  file, `ERR_CONNECTION_REFUSED`) is asked again, with its «Retry», once `/healthz` answers again, twice
 *  at most; anything else fails at once. */
export async function pick(page: Page, testid: string, query: string, text: string): Promise<void> {
  const input = page.locator(`[data-testid=${testid}] input`);
  const option = page.locator(`[data-testid^=${testid}-option-]`, { hasText: text }).first();
  const failed = page.locator(`[data-testid=${testid}-error]`);
  await input.click();
  await input.fill(query);
  for (let attempt = 1; ; attempt += 1) {
    await option.or(failed).first().waitFor({ state: 'visible' });
    if (await option.isVisible()) break;
    if (attempt === 3) throw new Error(`pick ${testid}: the search kept failing: ${await failed.innerText()}`);
    console.warn(`pick ${testid}: the search failed (attempt ${attempt}); asking it again once the server answers`);
    await expect
      .poll(async () => (await page.request.get(`${A}/healthz`).catch(() => null))?.status() ?? 0, { timeout: 30_000 })
      .toBe(200);
    await page.locator(`[data-testid=${testid}-retry]`).click();
  }
  await option.click();
}
