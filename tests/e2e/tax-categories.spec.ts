// Taxes → Categories in Chrome (TAX-F01, TAX-F02, TAX-F20, TAX-F21; apps/tax/WORKBOOK.md): the owner of hub `a` opens
// Taxes from its address and finds the Spanish factory catalogue (the 11 «System» categories with
// their rate in force today), the tabbar of the three sections that walks to Rules and Aliases, and
// «+» → «New tax category»: a malformed key is refused under Key (422), a good one closes the dialog
// and the row arrives live as «Custom». Screenshots of the page in the three viewports, and of the
// table's filter panel open in each (two columns from 834 px, a sheet below). A custom category is corrected in its
// window, and is deactivated and restored. What it creates is deleted after the
// file (`afterAll`).
import { expect, type Page, test } from '@playwright/test';

import { shot } from './captures';
import { afterADoubleTap } from './click-landing';
import { api } from './hub-api';
import { login, saveSessionForTheSweep } from './login';
import { shown, THREE_SIZES as FILTER_VIEWPORTS } from './page-on-view';
import { A } from './stack';
import { THREE_SIZES_TALL_TABLET as VIEWPORTS } from './screen';
import { noHorizontalScroll, rowAction } from './service-helpers';
import { cleanUp, createRule, freshCategory, pickSelect, searchFor, threeShots } from './tax-helpers';
import { discardChanges } from './unsaved-back-helpers';
import { openRowUnder } from './opened-row';

const SEED = [
  'product.generic',
  'product.reduced',
  'product.super_reduced',
  'restaurant.alcohol',
  'restaurant.delivery',
  'restaurant.drink',
  'restaurant.food',
  'retail.alcohol',
  'service.education',
  'service.generic',
  'service.health',
];

// What this file made goes after it: categories are never deleted by the app (tax-helpers.ts).
test.afterAll(cleanUp);

/** Waits for the categories list to paint its first result (rows or the empty state). */
async function listReady(page: Page): Promise<void> {
  await shown(page).locator('[data-testid=tax-categories-row], [data-testid=tax-categories-empty]').first().waitFor({ state: 'visible' });
}

const rowIds = (page: Page) => shown(page).locator('[data-testid=tax-categories-row]').evaluateAll((rows) => rows.map((r) => r.getAttribute('data-id')));

test('TAX-F01: the owner sees the Spanish factory categories, filters them by Origin and walks the tabs', async ({ page }) => {
  await login(page, A, '/tax/categories');
  await listReady(page);
  await expect(shown(page).locator('ion-title, .app-topbar__title').first()).toBeVisible();

  // Origin «System» behind the table's funnel: exactly the eleven categories of the factory catalogue,
  // with their rate; the funnel counts 1.
  await shown(page).locator('[data-testid=tax-categories-filters-toggle]').click();
  const panel = shown(page).locator('[data-testid=tax-categories-filters-panel]');
  await expect(panel).toBeVisible();
  await panel.locator('[data-testid=tax-categories-filter-is_system]').click();
  const popover = page.locator('ion-popover.select-popover');
  await popover.locator('ion-radio').filter({ hasText: /^\s*(System|Sistema)\s*$/ }).click();
  await expect(popover).toHaveCount(0);
  await panel.locator('[data-testid=tax-categories-filters-apply]').click();
  await expect(panel).toBeHidden();
  await expect(shown(page).locator('[data-testid=tax-categories-filters-count]')).toHaveText('1');
  await expect.poll(async () => (await rowIds(page)).sort()).toEqual(SEED);
  const food = shown(page).locator('[data-testid=tax-categories-row][data-id="restaurant.food"]');
  await expect(food).toContainText('10.00%');
  await expect(shown(page).locator('[data-testid=tax-categories-row][data-id="service.health"]')).toContainText(/Exempt|Exenta/);
  await page.screenshot({ path: shot('tax-categories-seed-1280') });

  // The tabbar walks the three sections (each on its own address).
  await shown(page).locator('[data-testid=tab-rules]').click();
  await page.waitForURL(/\/tax\/rules$/);
  await shown(page).locator('[data-testid=tax-rules-row], [data-testid=tax-rules-empty]').first().waitFor();
  await shown(page).locator('[data-testid=tab-aliases]').click();
  await page.waitForURL(/\/tax\/aliases$/);
  await shown(page).locator('[data-testid=tax-aliases-row]').first().waitFor();
  await shown(page).locator('[data-testid=tab-categories]').click();
  await page.waitForURL(/\/tax\/categories$/);
  await listReady(page);
});

test('TAX-F02: a malformed key is refused under Key; a good category closes the dialog and arrives live as «Custom»', async ({ page, context }) => {
  await login(page, A, '/tax/categories');
  await listReady(page);
  const key = `e2e.cat_${Date.now().toString(36)}`;

  await shown(page).locator('[data-testid=tax-categories-add]').click();
  const dialog = page.locator('ion-modal[data-testid=tax-category-form]');
  await expect(dialog).toBeVisible();
  await dialog.locator('[data-testid=tax-category-form-key] input').fill('Bad Key!');
  await dialog.locator('[data-testid=tax-category-form-name] input').fill('E2E books');
  await page.screenshot({ path: shot('tax-categories-new-1280') });
  await dialog.locator('[data-testid=tax-category-form-submit]').click();
  // 422: the message under Key, the dialog open with what was typed.
  const keyField = dialog.locator('[data-testid=tax-category-form-key]');
  await expect(keyField).toHaveClass(/ion-invalid/);
  await expect(keyField.locator('.error-text')).not.toBeEmpty();
  await expect(dialog.locator('[data-testid=tax-category-form-key] input')).toHaveValue('Bad Key!');
  await page.screenshot({ path: shot('tax-categories-new-422-1280') });

  await dialog.locator('[data-testid=tax-category-form-key] input').fill(key);
  await afterADoubleTap(page);
  await dialog.locator('[data-testid=tax-category-form-submit]').click();
  await expect(dialog).toBeHidden();
  const search = shown(page).locator('[data-testid=tax-categories-search] input');
  await search.fill(key);
  const row = shown(page).locator(`[data-testid=tax-categories-row][data-id="${key}"]`);
  await expect(row).toBeVisible();
  await expect(row).toContainText(/Custom|Propia/);
  await expect(row).toContainText('—');

  // The same key again: the 409 under Key, with the server's words.
  await shown(page).locator('[data-testid=tax-categories-add]').click();
  await dialog.locator('[data-testid=tax-category-form-key] input').fill(key);
  await dialog.locator('[data-testid=tax-category-form-name] input').fill('Again');
  await dialog.locator('[data-testid=tax-category-form-submit]').click();
  await expect(dialog.locator('[data-testid=tax-category-form-key] .error-text')).toContainText(/already a tax category|Ya hay una categoría/);
  // «Cancel» asks before losing the refused category (BASE-F05): the person discards it.
  await discardChanges(page, () => dialog.locator('[data-testid=tax-category-form-cancel]').click());

  // Server-side evidence: one category with that key.
  const res = await api<{ total: number }>(context, A, 'GET', `/tax/categories?key=${key}`);
  expect(res.data.total).toBe(1);
});

// flow: none — the column filters sit behind the table's funnel.
test('Categories filter by Key behind the funnel, with its count, the panel open at every width', async ({ page }) => {
  await login(page, A, '/tax/categories');
  for (const vp of FILTER_VIEWPORTS) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.goto(`${A}/tax/categories`);
    await listReady(page);
    const table = shown(page).locator('.data-table');
    const panel = table.locator('[data-testid=tax-categories-filters-panel]');
    await table.locator('[data-testid=tax-categories-filters-toggle]').click();
    await expect(panel).toBeVisible();
    await panel.locator('[data-testid=tax-categories-filter-key] input').fill('restaurant.food');
    await panel.locator('[data-testid=tax-categories-filters-apply]').click();
    await expect(panel).toBeHidden();
    await expect(table.locator('[data-testid=tax-categories-filters-count]')).toHaveText('1');
    await expect.poll(() => rowIds(page)).toEqual(['restaurant.food']);
    await table.locator('[data-testid=tax-categories-filters-toggle]').click();
    await expect(panel).toBeVisible();
    await page.waitForTimeout(400);
    await page.screenshot({ path: shot(`FIX-DATATABLE-HUB-FILTERS-1-tax-${vp.label}`) });
    await panel.locator('[data-testid=tax-categories-filters-clear]').click();
    await expect(table.locator('[data-testid=tax-categories-filters-count]')).toHaveCount(0);
    await panel.locator('[data-testid=tax-categories-filters-close]').click();
    await expect(panel).toBeHidden();
  }
});

test('Categories in the three viewports: no horizontal scroll; on a phone a row is named and its key waits under it', async ({ page }) => {
  await login(page, A, '/tax/categories');
  for (const vp of VIEWPORTS) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.goto(`${A}/tax/categories`);
    await listReady(page);
    await noHorizontalScroll(page, vp.label);
    if (vp.width === 390) {
      // The same table: the first column names the category, and its key waits under the row behind its arrow.
      const food = shown(page).locator('[data-testid=tax-categories-row][data-id="restaurant.food"]');
      await expect(food.locator('th')).not.toContainText('restaurant.food');
      await expect(await openRowUnder(page, food)).toContainText('restaurant.food');
    }
    await page.screenshot({ path: shot(`tax-categories-${vp.label}`) });
  }
});

type CategoryPage = { rows: Array<{ key: string; name: string; is_active: boolean }>; total: number };

// flow: TAX-F20
test('TAX-F20: «Edit» corrects the name of a custom category in its window; its key never changes', async ({ page, context }) => {
  await login(page, A, '/tax/categories');
  await saveSessionForTheSweep(context);
  const key = await freshCategory(context, 'f20');
  await listReady(page);
  await searchFor(page, 'categories', key);
  await rowAction(page, 'tax-categories', key, 'edit');
  const dialog = page.locator('ion-modal[data-testid=tax-category-form]');
  await expect(dialog).toContainText('Edit tax category');
  await expect(dialog.locator('[data-testid=tax-category-form-key] input')).toHaveValue(key);
  await expect(dialog.locator('[data-testid=tax-category-form-key] input')).toBeDisabled();
  await threeShots(page, 'TAX-F20', () => dialog.locator('[data-testid=tax-category-form-submit]'));
  await dialog.locator('[data-testid=tax-category-form-name] input').fill(`E2E corrected ${key}`);
  await dialog.locator('[data-testid=tax-category-form-submit]').click();
  await expect(dialog).toBeHidden();
  await expect(shown(page).locator(`[data-testid=tax-categories-row][data-id="${key}"]`)).toContainText(`E2E corrected ${key}`);
  const saved = await api<CategoryPage>(context, A, 'GET', `/tax/categories?key=${key}`);
  expect(saved.data.rows.map((row) => [row.key, row.name])).toEqual([[key, `E2E corrected ${key}`]]);
});

// flow: TAX-F21
test('TAX-F21: «Deactivate» asks first and takes the category out of the choices; «Restore» brings it back', async ({ page, context }) => {
  await login(page, A, '/tax/categories');
  const key = await freshCategory(context, 'f21');
  await createRule(context, { country_code: 'ES', tax_category_key: key, rate_pct: 10 });
  await listReady(page);
  await searchFor(page, 'categories', key);
  await rowAction(page, 'tax-categories', key, 'deactivate');
  const confirm = page.locator('ion-modal[data-testid=tax-category-deactivate]');
  await expect(confirm).toContainText('Deactivate tax category');
  await expect(confirm).toContainText('What was already sold does not change.');
  await threeShots(page, 'TAX-F21', () => confirm.locator('[data-testid=tax-category-deactivate-submit]'));
  await confirm.locator('[data-testid=tax-category-deactivate-submit]').click();
  await expect(confirm).toBeHidden();
  await expect(shown(page).locator('[data-testid=tax-categories-empty]')).toBeVisible();
  // What another app offers to choose no longer has it.
  const offered = await api<CategoryPage>(context, A, 'GET', `/tax/categories?key=${key}`);
  expect(offered.data.total).toBe(0);

  await pickSelect(page, shown(page).locator('[data-testid=tax-categories-status]'), /^Deactivated$/);
  await rowAction(page, 'tax-categories', key, 'restore');
  await expect(shown(page).locator('[data-testid=tax-categories-empty]')).toBeVisible();
  const back = await api<CategoryPage>(context, A, 'GET', `/tax/categories?key=${key}`);
  expect(back.data.rows.map((row) => [row.key, row.is_active])).toEqual([[key, true]]);
});
