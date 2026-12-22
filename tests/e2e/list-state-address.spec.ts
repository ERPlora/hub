// The state of the rows a list shows is in its address when its selector is the screen's own, beside the table's filters
// (TAX-F01, TAX-F03, TABLE-F22 and the agenda's «Filter by status»): a pick is kept on a reload, from its link in another
// tab and coming back from another screen, with the search beside it; the first choice leaves the address clean. In the
// three sizes for Categories. No list of the Hub may leave it out (base/frontend/list-state-in-address.test.ts); this is
// what the browser walks.
import { expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import { login, saveSessionForTheSweep } from './login';
import { chosen, shown, testid, THREE_SIZES } from './page-on-view';
import { openInside } from './router';
import { A } from './stack';
import { cleanUp, createRule, freshCategory, pickSelect, searchFor } from './tax-helpers';

test.afterAll(cleanUp);


test('TAX-F01: the status of Categories comes back with its deactivated category on a reload, from its link and going back', async ({ page, context }) => {
  await login(page, A, '/tax/categories');
  await saveSessionForTheSweep(context);
  const key = await freshCategory(context, 'state');
  expect((await api(context, A, 'POST', '/tax/categories/deactivate', { tax_category_key: key })).status).toBe(200);
  const status = testid(page, 'tax-categories-status');
  const old = (on: Page): Locator => shown(on).locator(`[data-testid=tax-categories-row][data-id="${key}"]`);
  for (const size of THREE_SIZES) {
    await page.setViewportSize({ width: size.width, height: size.height });
    await page.goto(`${A}/tax/categories`);
    await expect(testid(page, 'tax-categories-row').first()).toBeVisible();
    await expect(page).toHaveURL(/\/tax\/categories$/);
    await expect(old(page)).toHaveCount(0);

    await pickSelect(page, status, /^\s*(Deactivated|Desactivadas)\s*$/);
    await expect(page).toHaveURL(/\/tax\/categories\?status=inactive$/);
    await searchFor(page, 'categories', key);
    await expect(page).toHaveURL(/status=inactive/);
    await expect(page).toHaveURL(new RegExp(`search=${key}`));

    await page.reload();
    await expect(old(page)).toBeVisible();
    expect(await chosen(status)).toBe('inactive');
    await capture(page, `LIST-STATE-ADDRESS-reloaded-${size.width}`);

    const shared = await context.newPage();
    await shared.goto(page.url());
    await expect(old(shared)).toBeVisible();
    await shared.close();

    await openInside(page, '/inventory/products');
    await expect(page).toHaveURL(/\/inventory\/products$/);
    await page.goBack();
    await expect(old(page)).toBeVisible();
    expect(await chosen(status)).toBe('inactive');

    await pickSelect(page, status, /^\s*(Active|Activas)\s*$/);
    await expect(page).not.toHaveURL(/status=/);
    await expect(page).toHaveURL(new RegExp(`search=${key}`));
  }
});

test('TAX-F03: the status of Rules chosen from a later page starts from the first one and comes back on a reload', async ({ page, context }) => {
  await login(page, A, '/tax/rules');
  const key = await freshCategory(context, 'state_rules');
  const rule = await createRule(context, { country_code: 'ES', tax_category_key: key, rate_pct: 10 });
  expect((await api(context, A, 'POST', '/tax/rules/deactivate', { id: rule.id })).status).toBe(200);
  await page.goto(`${A}/tax/rules?size=10&page=2`);
  await expect(testid(page, 'tax-rules-row').first()).toBeVisible();
  await pickSelect(page, testid(page, 'tax-rules-status'), /^\s*(All|Todas)\s*$/);
  await expect(page).toHaveURL(/\/tax\/rules\?(size=10&status=all|status=all&size=10)$/);
  await searchFor(page, 'rules', key);
  await page.reload();
  await expect(shown(page).locator(`[data-testid=tax-rules-row][data-id="${rule.id}"]`)).toBeVisible();
  expect(await chosen(testid(page, 'tax-rules-status'))).toBe('all');
});

test('TABLE-F22: the tab of the room’s checks comes back on a reload', async ({ page }) => {
  await login(page, A, '/table/sessions');
  await testid(page, 'table-sessions-segment-closed').click();
  await expect(page).toHaveURL(/\/table\/sessions\?view=closed$/);
  await page.reload();
  await expect(testid(page, 'table-sessions-segment')).toBeVisible();
  expect(await chosen(testid(page, 'table-sessions-segment'))).toBe('closed');
  await testid(page, 'table-sessions-segment-open').click();
  await expect(page).toHaveURL(/\/table\/sessions$/);
});

test('the status the agenda is filtered by comes back on a reload', async ({ page }) => {
  await login(page, A, '/appointment/agenda');
  await pickSelect(page, testid(page, 'appointment-toolbar-status'), /^\s*(Cancelled|Canceled|Cancelada)\s*$/);
  await expect(page).toHaveURL(/\/appointment\/agenda\?status=cancelled$/);
  await page.reload();
  await expect(testid(page, 'appointment-toolbar-status')).toBeVisible();
  expect(await chosen(testid(page, 'appointment-toolbar-status'))).toBe('cancelled');
});
