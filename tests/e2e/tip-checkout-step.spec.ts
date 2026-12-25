// flow: TIP-F02 — with Tips on and «Ask for a tip at the charge» turned on, the till's Charge sheet shows the «Tip» row
// of the payment method chosen, opening on the suggestion the settings mark, and who the tip is for: the person chosen
// to serve the check. The card charges the sale and the tip together, the sale's payment carries the tip apart from its
// total, and the tip is recorded with that sale and that person. Seen at a
// phone, an Android tablet on its side and a desk. The row comes with the sheet: its tenders wait for the tips, so the
// keypad never moves when the row comes. What this file makes (its product, its sales, their tips and its member of
// the team) is deleted after it, and the settings and the apps it changed go back as they were.
import { expect, type Route, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { capture } from './captures';
import { api } from './hub-api';
import { login, saveSessionForTheSweep } from './login';
import { horizontalOverflow, scrolledTo, shown } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import { cleanInventory, createProduct, type Product } from './inventory-helpers';
import { asksFor } from './live-subscriptions';
import { addToTill, cleanSales, drawerOff, openTillCart, stamp } from './sale-helpers';

const RUN = stamp();
const BEA = `E2E Tip Bea ${RUN}`;
/** A low phone, a tablet upright and on its side, and a desk. */
const SIZES = [
  { width: 375, height: 667 },
  { width: 820, height: 1180 },
  { width: 1280, height: 800 },
  { width: 1440, height: 900 },
];

interface Method {
  id: string;
  type: string;
}
interface Settings {
  enabled: boolean;
  preselected: number;
}
interface Tip {
  sale_number: string;
  member_name: string;
  method_type: string;
  amount: number;
  status: string;
}
interface Sale {
  number: string;
  total: number;
  payments: { method_id: string; amount: number; extra: number; extra_label: string }[];
}

const turnedOn: string[] = [];
let before: Settings;
let product: Product;
let card: Method;
let bea: { id: string; full_name: string };

test.beforeAll(async ({ browser }) => {
  const context = await browser.newContext({ baseURL: A });
  const page = await context.newPage();
  await login(page, A, '/sale/pos');
  await turnOnMissing(context, A, ['tip'], turnedOn);
  before = (await api<Settings>(context, A, 'GET', '/tip/settings')).data;
  const saved = await api(context, A, 'POST', '/tip/settings', { enabled: true, preselected: 2 });
  expect(saved.status, JSON.stringify(saved.data)).toBe(200);
  const methods = await api<{ rows: Method[] }>(context, A, 'GET', '/sale/payment_methods?limit=100');
  card = methods.data.rows.find((row) => row.type === 'card')!;
  product = await createProduct(context, { name: `E2E Tip ${RUN}`, sku: `E2E-TIP-${RUN}`, price: 1000 });
  // Cash without a cash session: the drawer's lock is sale-cash-gate.spec.ts's.
  await drawerOff(context);
  const member = await api<typeof bea>(context, A, 'POST', '/staff/members', { first_name: BEA, last_name: 'Ruiz' });
  expect(member.status, JSON.stringify(member.data)).toBe(201);
  bea = member.data;
  await context.close();
});

test.afterAll(async ({ browser }) => {
  // A tip keeps its sale: it goes first, or the sales of this run could not be deleted.
  psql(`delete from tip_tip where sale_id in (select sale_id from sale_saleline where sku = 'E2E-TIP-${RUN}')`);
  cleanSales();
  cleanInventory();
  psql("delete from staff_member where first_name like 'E2E Tip Bea %'");
  const context = await browser.newContext({ baseURL: A });
  const page = await context.newPage();
  await login(page, A, '/sale/pos');
  await api(context, A, 'POST', '/tip/settings', { enabled: before.enabled, preselected: before.preselected });
  await turnOffTurnedOn(context, A, turnedOn);
  await context.close();
});

test('TIP-F02: the Charge sheet proposes the tips of the payment method for whoever serves, and the tip chosen is charged and recorded with its sale and that person', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, A, '/sale/pos');
  await saveSessionForTheSweep(page.context());
  await addToTill(page, product);
  await shown(page).locator('[data-testid=pos-staff-chip]').click();
  await page.locator(`[data-testid=pos-staff-${bea.id}]:visible`).click();
  await expect(shown(page).locator('[data-testid=pos-staff-chip]')).toContainText(BEA);
  await shown(page).locator('[data-testid=pos-charge]').click();
  const sheet = page.locator('[data-testid=sale-checkout-modal]');
  const step = sheet.locator('[data-testid=tip-step]');
  await expect(step).toBeVisible();
  await sheet.locator(`[data-testid=sale-checkout-method-${card.id}]`).click();

  // The settings mark the second suggestion: 5 % of €10.00.
  await expect(step.locator('[data-testid=tip-step-suggestion-1]')).toHaveAttribute('aria-pressed', 'true');
  await expect(step.locator('[data-testid=tip-step-none]')).toHaveAttribute('aria-pressed', 'false');
  await expect(step.locator('[data-testid=tip-step-suggestion-1]')).toContainText(/0[.,]50/);
  await expect(step.locator('[data-testid=tip-step-none]')).toBeVisible();
  await expect(step.locator('[data-testid=tip-step-for]')).toHaveText(new RegExp(`^(For|Para) ${bea.full_name}$`));
  await expect(sheet.locator('[data-testid=sale-checkout-added]')).toContainText(/\+ .*0[.,]50.* (tip|de propina)/);
  await expect(sheet.locator('[data-testid=sale-checkout-confirm]')).toContainText(/10[.,]50/);
  for (const size of SIZES) {
    await page.setViewportSize(size);
    await scrolledTo(step);
    await expect(step).toBeInViewport();
    expect(await horizontalOverflow(page), `${size.width}x${size.height}`).toBe(0);
    await capture(page, `tip-checkout-step-${size.width}x${size.height}`);
  }
  await page.setViewportSize({ width: 1440, height: 900 });

  // «Other amount» takes what is typed.
  await step.locator('[data-testid=tip-step-custom]').click();
  await step.locator('[data-testid=tip-step-amount] input').fill('1,20');
  await expect(sheet.locator('[data-testid=sale-checkout-confirm]')).toContainText(/11[.,]20/);
  await capture(page, 'tip-checkout-step-other-amount-1440x900');

  await sheet.locator('[data-testid=sale-checkout-confirm]').click();
  await expect(sheet).toBeHidden();
  await expect(page.locator('[data-testid=sale-document-modal] [data-testid=sale-receipt]')).toBeVisible();

  const tips = await api<{ rows: Tip[] }>(page.context(), A, 'GET', '/tip/tips?limit=5');
  const tip = tips.data.rows[0];
  expect([tip.method_type, tip.amount, tip.status, tip.member_name]).toEqual(['card', 120, 'active', bea.full_name]);
  const sale = await api<Sale>(page.context(), A, 'GET', `/sale/sales/detail?sale=${tip.sale_number}`);
  expect(sale.status, JSON.stringify(sale.data)).toBe(200);
  expect(sale.data.total).toBe(1000);
  expect(sale.data.payments.map((payment) => [payment.method_id, payment.amount, payment.extra, payment.extra_label])).toEqual([
    [card.id, 1000, 120, expect.stringMatching(/^(Tip|Propina)$/)],
  ]);
});

test('TIP-F02: the «Tip» row comes with the sheet: the keypad waits for the tips and comes with the row', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, A, '/sale/pos');
  await addToTill(page, product);
  // What asks for the tips (the stream opened with them, or the change that adds them to it) is held back, as on a slow
  // network, until the sheet has been looked at.
  const held: Route[] = [];
  let holding = true;
  await page.route('**/api/live**', (route) =>
    holding && asksFor(route.request(), (sub) => sub.op === 'tip.suggestion.get') ? void held.push(route) : route.continue(),
  );
  await shown(page).locator('[data-testid=pos-charge]').click();
  const sheet = page.locator('[data-testid=sale-checkout-modal]');
  const keypad = sheet.locator('[data-testid=sale-checkout-keypad]');
  const step = sheet.locator('[data-testid=tip-step]');
  await expect.poll(() => held.length, 'the sheet reads the tips').toBeGreaterThan(0);
  await expect(sheet.locator('[data-testid=sale-checkout-methods-loading]')).toBeVisible();
  await expect(keypad, 'no keypad before the row').toBeHidden();
  await expect(step).toBeHidden();
  await capture(page, 'tip-checkout-step-waiting-1440x900');

  holding = false;
  for (const route of held) await route.continue();
  await expect(keypad).toBeVisible();
  expect(await step.isVisible(), 'the row is there when the keypad comes').toBe(true);
  await expect(step.locator('[data-testid=tip-step-suggestion-1]')).toContainText(/0[.,]50/);
});

/** The «Tip» row of a cash charge on a low phone, a suggestion chosen to begin with: every key of the keypad whole above
 *  the foot as the sheet opens (hub#4516: its two rows of options put the last rows of keys under «Charge»). */
test('TIP-F02: on a low phone the «Tip» row leaves the whole cash keypad above «Charge» as the sheet opens', async ({ page }) => {
  for (const size of [{ width: 375, height: 667 }, { width: 375, height: 812 }]) {
    const where = `${size.width}x${size.height}`;
    await page.setViewportSize(size);
    await login(page, A, '/sale/pos');
    await addToTill(page, product);
    await openTillCart(page);
    await shown(page).locator('[data-testid=pos-charge]').click();
    const sheet = page.locator('[data-testid=sale-checkout-modal]');
    await expect(sheet.locator('[data-testid=tip-step-suggestion-1]')).toBeVisible();
    await expect(sheet.locator('[data-testid=sale-checkout-keypad]')).toBeVisible();
    const keys = await sheet.evaluate((root) => ({
      scrolled: root.querySelector('.sale-checkout')?.scrollTop ?? -1,
      foot: root.querySelector('.sheet-foot')?.getBoundingClientRect().top ?? 0,
      bottoms: [...root.querySelectorAll('[data-testid=sale-checkout-keypad] > button')].map((key) => key.getBoundingClientRect().bottom),
    }));
    expect(keys.scrolled, `the sheet as it opens at ${where}`).toBe(0);
    expect(keys.bottoms, `the keypad at ${where}`).toHaveLength(12);
    expect(Math.max(...keys.bottoms), `the lowest key above the foot at ${where}`).toBeLessThanOrEqual(keys.foot + 0.5);
    await capture(page, `tip-checkout-step-keypad-${where}`);
    await sheet.locator('[data-testid=sale-checkout-close]').click();
    await expect(sheet).toBeHidden();
  }
});
