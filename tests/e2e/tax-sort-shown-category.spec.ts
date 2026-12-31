// flow: TAX-F03, TAX-F13
// Taxes › Rules and Aliases sort their Category column by the name it shows, in the Hub's language, never by the key
// a category has inside: a custom «Takeaway food» (key e2e.takeaway_…) goes after «Service — generic», not first.
import { expect, type Page, test } from '@playwright/test';

import { api } from './hub-api';
import { login, saveSessionForTheSweep } from './login';
import { shown } from './page-on-view';
import { A } from './stack';
import { cleanUp, createRule, listReady, rows } from './tax-helpers';

test.afterAll(cleanUp);

/** Where the first row holding each text is in the list as painted (-1: not on this page). */
async function placesOf(page: Page, section: 'rules' | 'aliases', ...texts: string[]): Promise<number[]> {
  const painted = await rows(page, section).allInnerTexts();
  return texts.map((text) => painted.findIndex((row) => row.includes(text)));
}

async function sortByCategory(page: Page, direction: 'ascending' | 'descending'): Promise<void> {
  const header = shown(page).locator('thead th[data-column=tax_category_key]');
  await header.locator('button').click();
  await expect(header).toHaveAttribute('aria-sort', direction);
}

test('a custom category sorts by the name the Category column shows, in Rules and in Aliases', async ({ page }) => {
  const id = Date.now().toString(36);
  const key = `e2e.takeaway_${id}`;
  const name = `Takeaway food ${id}`;
  const alias = `e2e takeaway ${id}`;
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, A, '/tax/rules');
  await saveSessionForTheSweep(page.context());
  expect((await api(page.context(), A, 'POST', '/tax/categories', { key, name })).status).toBe(201);
  await createRule(page.context(), { country_code: 'ES', tax_category_key: key, rate_pct: '10' });
  expect((await api(page.context(), A, 'POST', '/tax/aliases', { alias, tax_category_key: key })).status).toBe(201);

  await page.reload();
  await listReady(page, 'rules');
  await expect(rows(page, 'rules').filter({ hasText: name })).toHaveCount(1);
  const [own, service] = await placesOf(page, 'rules', name, 'Service — generic');
  expect(service, 'the factory rule of «Service — generic» is on the first page').toBeGreaterThanOrEqual(0);
  expect(own, 'by Category ascending, «Takeaway food» after «Service — generic»').toBeGreaterThan(service);

  await page.goto('/tax/aliases');
  await listReady(page, 'aliases');
  await sortByCategory(page, 'ascending');
  await expect(async () => {
    const [ownAlias, beer] = await placesOf(page, 'aliases', alias, 'beer');
    expect(beer, 'the shipped alias «beer» (Restaurant — alcohol) is on the first page').toBeGreaterThanOrEqual(0);
    expect(ownAlias, 'by Category ascending, «Takeaway food» after «Restaurant — alcohol»').toBeGreaterThan(beer);
  }).toPass();
  await sortByCategory(page, 'descending');
  await expect(async () => {
    const [ownAlias, beer] = await placesOf(page, 'aliases', alias, 'beer');
    expect(ownAlias, 'by Category descending, «Takeaway food» before «Restaurant — alcohol»').toBeLessThan(beer);
    expect(ownAlias).toBeGreaterThanOrEqual(0);
  }).toPass();
});
