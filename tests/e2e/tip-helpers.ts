// Tips asking for a tip at the till's charge for a spec, and given back after it as the spec found them; the Charge
// sheet opened with its «Tip» row, what the specs read back of it, and its captures at the three sizes.
import { type Browser, type BrowserContext, expect, type Locator, type Page } from '@playwright/test';

import { forgetSessions } from './cash-session-helpers';
import { A, api, capture, horizontalOverflow, login, psql, saveSessionForTheSweep, turnOffTurnedOn, turnOnMissing } from './helpers';
import { cleanInventory, type Product } from './inventory-helpers';
import { openCharge } from './sale-charge-helpers';
import { addToTill, cleanSales } from './sale-helpers';
import { THREE_SIZES } from './screen';
import { ownerPage } from './service-helpers';

export interface TipSettings {
  enabled: boolean;
  preselected: number;
}

/** A payment method of the business, as the specs choose it. */
export interface PayMethod {
  id: string;
  type: string;
}

/** A tip as Tips lists it. */
export interface TipRow {
  id: string;
  sale_id: string | null;
  sale_number: string;
  method_type: string;
  amount: number;
}

/** Tips on (noted in `turnedOn` when this turned it on) and asking for a tip at the charge, opening on the suggestion
 *  `preselected`. Returns its settings as they were, for `tipsBack`. */
export async function askForTips(context: BrowserContext, turnedOn: string[], preselected: number): Promise<TipSettings> {
  await turnOnMissing(context, A, ['tip'], turnedOn);
  const before = (await api<TipSettings>(context, A, 'GET', '/tip/settings')).data;
  const saved = await api(context, A, 'POST', '/tip/settings', { enabled: true, preselected });
  expect(saved.status, JSON.stringify(saved.data)).toBe(200);
  return before;
}

/** Tips' settings and apps back as `askForTips` found them. */
export async function tipsBack(context: BrowserContext, before: TipSettings, turnedOn: string[]): Promise<void> {
  await api(context, A, 'POST', '/tip/settings', { enabled: before.enabled, preselected: before.preselected });
  await turnOffTurnedOn(context, A, turnedOn);
}

/** The business's payment methods. */
export async function payMethods(context: BrowserContext): Promise<PayMethod[]> {
  return (await api<{ rows: PayMethod[] }>(context, A, 'GET', '/sale/payment_methods?limit=100')).data.rows;
}

/** What a spec that charged its product `sku` with tips leaves, gone: its tips first (a tip keeps its sale), its sales,
 *  products and the cash sessions it `opened`; and Tips back as `askForTips` found it. */
export async function tipSpecGone(browser: Browser, left: { sku: string; before: TipSettings; turnedOn: string[]; opened: Set<string> }): Promise<void> {
  psql(`delete from tip_tip where sale_id in (select sale_id from sale_saleline where sku = '${left.sku}')`);
  cleanSales();
  cleanInventory();
  forgetSessions(left.opened);
  const { context } = await ownerPage(browser, '/sale/pos');
  await tipsBack(context, left.before, left.turnedOn);
  await context.close();
}

/** At the till of a desk, `product` on the check and «Charge» pressed: its sheet, and its «Tip» row on view. */
export async function chargeSheetWithTip(page: Page, product: Product): Promise<{ sheet: Locator; step: Locator }> {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, A, '/sale/pos');
  await saveSessionForTheSweep(page.context());
  await addToTill(page, product);
  const sheet = await openCharge(page);
  const step = sheet.locator('[data-testid=tip-step]');
  await expect(step).toBeVisible();
  return { sheet, step };
}

/** `look` scrolled into view at a low phone, an Android tablet upright and a desk, with nothing past the right edge,
 *  captured as `<name>-<W>x<H>`; then back at the desk. */
export async function lookedAtEachSize(page: Page, name: string, look: Locator): Promise<void> {
  for (const size of THREE_SIZES) {
    await page.setViewportSize(size);
    await look.scrollIntoViewIfNeeded();
    expect(await horizontalOverflow(page), `${name} at ${size.width}x${size.height}`).toBe(0);
    await capture(page, `${name}-${size.width}x${size.height}`);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
}
