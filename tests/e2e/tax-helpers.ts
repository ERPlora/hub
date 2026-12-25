// What the tax e2e specs share (apps/tax/WORKBOOK.md): the three sizes a flow is seen at, the
// screenshot of each, the cleanup of what a run made (categories are never deleted by the app), the
// API setup of a fresh category and its rules, and the pickers of the tax screens (a Combo and an
// `ion-select` popover). A row action is service-helpers.ts's `rowAction`, on the table `tax-<section>`.
import { type Browser, type BrowserContext, expect, type Locator, type Page } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import { login } from './login';
import { horizontalOverflow, shown } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import { countryRulesCleanup } from './country-rules';
import { snapshotSeries } from './invoice-helpers';
import { drawerOff } from './sale-helpers';

/** 390×844, 834×1112 and 1440×900: a phone, a tablet and a desk. */
export const FLOW_VIEWPORTS = [
  { label: '390', width: 390, height: 844 },
  { label: '834', width: 834, height: 1112 },
  { label: '1440', width: 1440, height: 900 },
] as const;

export type Section = 'categories' | 'rules' | 'aliases';

/** What a run made goes with the database's own hand (the hub `a`'s): components first, then rules,
 *  aliases and the categories, all under the `e2e.` keys and the `e2e ` aliases. */
export function cleanUp(): void {
  psql(
    [
      "delete from tax_taxalias where alias like 'e2e %' or category_id in (select id from tax_taxcategory where key like 'e2e.%')",
      "delete from tax_taxrule where parent_id is not null and category_id in (select id from tax_taxcategory where key like 'e2e.%')",
      "delete from tax_taxrule where category_id in (select id from tax_taxcategory where key like 'e2e.%')",
      "delete from tax_taxcategory where key like 'e2e.%'",
    ].join('; '),
  );
}

export { horizontalOverflow };

/** At each of the three sizes: `target` in sight, no sideways scroll, and `APP-TAX-<key>-<width>.png`. */
export async function threeShots(page: Page, key: string, target: () => Locator): Promise<void> {
  for (const vp of FLOW_VIEWPORTS) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    // A list lays its columns out again at each size: what was there is painted again, so it retries.
    await expect(async () => {
      const seen = target();
      await seen.scrollIntoViewIfNeeded({ timeout: 2000 });
      await expect(seen).toBeInViewport({ timeout: 1000 });
    }, `${key} at ${vp.label}`).toPass();
    await expect.poll(() => horizontalOverflow(page), `${key} at ${vp.label}: sideways scroll`).toBeLessThanOrEqual(1);
    await capture(page, `APP-TAX-${key}-${vp.label}`);
  }
}

/** A fresh category of this run, created through the API (setup, not the check). Its name carries its key: a rule's row
 *  names the rule by its category's name, and a search by the key waits for it. */
export async function freshCategory(context: BrowserContext, prefix: string): Promise<string> {
  const key = `e2e.${prefix}_${Date.now().toString(36)}`;
  const res = await api(context, A, 'POST', '/tax/categories', { key, name: `E2E ${key}` });
  expect(res.status, `create category ${key}`).toBe(201);
  return key;
}

export interface Rule {
  id: string;
  region_code: string | null;
  parent_id: string | null;
  valid_from: string | null;
  valid_to: string | null;
  is_active: boolean;
}

/** Deletes, in hub `a`, every rule of `country` (not Spain): the one a spec mounted to sell in a business it moved there,
 *  and any a killed run left (country-rules.ts). */
export function dropCountryRules(country: string): void {
  psql(countryRulesCleanup(country));
}

/** Creates a rule through the API (setup) and returns it. */
export async function createRule(context: BrowserContext, body: Record<string, unknown>): Promise<Rule> {
  const res = await api<Rule>(context, A, 'POST', '/tax/rules', body);
  expect(res.status, JSON.stringify(res.data)).toBe(201);
  return res.data;
}

/** The rules of a category (server-side evidence). */
export async function rulesOf(context: BrowserContext, key: string, status = 'all'): Promise<Rule[]> {
  const res = await api<{ rows: Rule[] }>(context, A, 'GET', `/tax/rules?tax_category_key=${key}&status=${status}&limit=100`);
  expect(res.status).toBe(200);
  return res.data.rows;
}

export const rows = (page: Page, section: Section): Locator => shown(page).locator(`[data-testid=tax-${section}-row]`);

/** Waits for a tax list to paint its first result (rows or its empty state). */
export async function listReady(page: Page, section: Section): Promise<void> {
  await shown(page).locator(`[data-testid=tax-${section}-row], [data-testid=tax-${section}-empty]`).first().waitFor({ state: 'visible' });
}

/** Narrows a tax list with its search box until its first row holds `text`. */
export async function searchFor(page: Page, section: Section, text: string): Promise<void> {
  await shown(page).locator(`[data-testid=tax-${section}-search] input`).fill(text);
  await expect(rows(page, section).first()).toContainText(text);
}

/** Types `text` in a Combo and picks the option `id` from its list. */
export async function pickCombo(page: Page, scope: Locator, testid: string, text: string, id: string): Promise<void> {
  const input = scope.locator(`[data-testid=${testid}] input`).first();
  await input.click();
  await input.fill(text);
  const option = page.locator(`[data-testid="${testid}-option-${id}"]`);
  await option.click();
  await expect(option).toHaveCount(0);
}

/** Opens an `ion-select` (popover interface) and picks the option whose text is `text`. */
export async function pickSelect(page: Page, select: Locator, text: string | RegExp): Promise<void> {
  await select.click();
  const popover = page.locator('ion-popover').last();
  await popover.waitFor({ state: 'visible' });
  await popover.locator('ion-radio, ion-item').filter({ hasText: text }).first().click();
  await expect(popover).toBeHidden();
}

/** In «New tax rule» (`dialog`), a 5.2 % surcharge of Spain for the category `key`: what TAX-F06 types before its root. */
export async function typeSpanishSurcharge(page: Page, dialog: Locator, key: string): Promise<void> {
  await pickCombo(page, dialog, 'tax-rule-form-country_code', 'Spain', 'ES');
  await pickCombo(page, dialog, 'tax-rule-form-tax_category_key', key, key);
  await dialog.locator('[data-testid=tax-rule-form-rate_pct] input').fill('5.2');
  await pickSelect(page, dialog.locator('[data-testid=tax-rule-form-tax_type]'), /^Surcharge$/);
}

/** The business back to the whole country: the other specs of the stack sell at the national VAT. */
export function wholeCountry(): void {
  psql("update tax_taxsettings set region_code = ''");
}

/** The tax settings painted: their form on screen. */
export async function taxSettingsReady(page: Page): Promise<void> {
  await shown(page).locator('[data-testid=tax-settings-form]').waitFor({ state: 'visible' });
}

/** The owner on the tax settings at a desk's size: their form, painted. */
export async function taxSettingsForm(page: Page): Promise<Locator> {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, A, '/tax/settings');
  await taxSettingsReady(page);
  return shown(page).locator('[data-testid=tax-settings-form]');
}

/** The owner's context for a spec that sells in a tax region: the invoice numbering kept to give back, and the drawer off
 *  (cash without a cash session: the drawer's lock is sale-cash-gate.spec.ts's). */
export async function regionSaleContext(browser: Browser): Promise<BrowserContext> {
  snapshotSeries();
  const context = await browser.newContext({ baseURL: A });
  const page = await context.newPage();
  await login(page, A, '/tax/settings');
  await drawerOff(context);
  return context;
}
