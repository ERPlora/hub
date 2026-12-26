// Tips asking for a tip at the till's charge for a spec, and given back after it as the spec found them; the Charge
// sheet opened with its «Tip» row, what the specs read back of it, and its captures at the three sizes. And what the
// specs of the team's tips start from: a check the employee served, and her own page. And the specs of the split: Tip
// pooling opened, and what they made gone after them.
import { type Browser, type BrowserContext, expect, type Locator, type Page } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { capture } from './captures';
import { api } from './hub-api';
import { login, saveSessionForTheSweep } from './login';
import { horizontalOverflow, shown } from './page-on-view';
import { psql } from './psql';
import { EMPLOYEE } from './saas-sign-in';
import { A } from './stack';
import { forgetSessions, freshSession } from './cash-session-helpers';
import { cleanInventory, createProduct, type Product } from './inventory-helpers';
import { openCharge } from './sale-charge-helpers';
import { addToTill, chargeByApi, cleanSales, drawerOff, restoreDrawer, type SaleOut } from './sale-helpers';
import { THREE_SIZES } from './screen';
import { ownerPage } from './service-helpers';
import { recordOf, staffCleanUp } from './staff-helpers';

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

/** What a spec that charges its own product with tips at the till starts from: Tips asking for one at the charge (as
 *  they were, in `before`, and the apps it turned on), the payment methods, a cash session opened for it and its
 *  product. `tipSpecGone` takes it all back. */
export interface TipCharges {
  before: TipSettings;
  turnedOn: string[];
  opened: Set<string>;
  methods: PayMethod[];
  session: string;
  product: Product;
}

/** Everything a spec needs to charge `product` (made here) with tips at the till. */
export async function readyToChargeTips(browser: Browser, product: { name: string; sku: string; price: number }): Promise<TipCharges> {
  const turnedOn: string[] = [];
  const opened = new Set<string>();
  const { context } = await ownerPage(browser, '/sale/pos');
  const before = await askForTips(context, turnedOn, 0);
  const methods = await payMethods(context);
  const session = await freshSession(context, opened);
  const made = await createProduct(context, product);
  await context.close();
  return { before, turnedOn, opened, methods, session, product: made };
}

/** At the till, the spec's product charged by `type` with `tip` typed in the «Tip» row (`tendered`: the keys pressed
 *  for the cash handed over): its ticket, open after the charge. */
export async function chargeWithTip(page: Page, charges: TipCharges, how: { type: 'card' | 'cash'; tip: string; tendered?: string[] }): Promise<Locator> {
  await addToTill(page, charges.product);
  const sheet = await openCharge(page);
  const step = sheet.locator('[data-testid=tip-step]');
  await expect(step).toBeVisible();
  await sheet.locator(`[data-testid=sale-checkout-method-${charges.methods.find((method) => method.type === how.type)!.id}]`).click();
  await step.locator('[data-testid=tip-step-custom]').click();
  await step.locator('[data-testid=tip-step-amount] input').fill(how.tip);
  for (const key of how.tendered ?? []) await sheet.locator(`[data-testid=sale-checkout-keypad-${key}]`).click();
  await sheet.locator('[data-testid=sale-checkout-confirm]').click();
  await expect(sheet).toBeHidden();
  const receipt = page.locator('[data-testid=sale-document-modal] [data-testid=sale-receipt]');
  await expect(receipt).toBeVisible();
  return receipt;
}

/** The tip recorded last, as Tips lists it. */
export async function newestTip(page: Page): Promise<TipRow> {
  return (await api<{ rows: TipRow[] }>(page.context(), A, 'GET', '/tip/tips?limit=1')).data.rows[0];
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

/** What a spec of the team's tips starts from: when it began, the employee's record of Staff, the check she served and
 *  the apps it turned on. */
export interface ServedCheck {
  started: string;
  bea: { id: string; full_name: string };
  saleNumber: string;
  turnedOn: string[];
}

/** Tips and Time clock on, the drawer off (a cash tip then takes no open session), the employee's record of Staff linked
 *  to her user and clocked in, and a check by card she served, of the product `sku`. The owner's context stays open for
 *  the spec's own tips; the spec closes it. */
export async function checkServedByTheEmployee(browser: Browser, run: string, sku: string): Promise<{ served: ServedCheck; context: BrowserContext }> {
  const started = new Date().toISOString();
  // Her user has to have entered once for a record of Staff to be linked to it.
  const employee = await browser.newContext({ baseURL: A });
  await login(await employee.newPage(), A, '/tip/mine', EMPLOYEE);
  await employee.close();
  const turnedOn: string[] = [];
  const { context } = await ownerPage(browser, '/sale/pos');
  await turnOnMissing(context, A, ['tip', 'attendance'], turnedOn);
  await drawerOff(context);
  const bea = await recordOf(context, EMPLOYEE.email, `E2E Tip Bea ${run}`);
  const clockIn = await api(context, A, 'POST', '/attendance/clock_in', { member_id: bea.id });
  expect([200, 201, 409], JSON.stringify(clockIn.data)).toContain(clockIn.status);
  const product = await createProduct(context, { name: `E2E Tip ${sku}`, sku, price: 2000 });
  const sale = await chargeByApi(context, { lines: [{ product: product.sku, quantity: '1' }], payments: [{ method: 'card' }], staff_id: bea.id });
  return { served: { started, bea, saleNumber: sale.number, turnedOn }, context };
}

/** What `checkServedByTheEmployee` and the spec made since it began, gone — tips, declarations, payouts, the working
 *  day, sales and products — and the drawer and the apps back as they were. */
export async function servedCheckGone(browser: Browser, served: ServedCheck): Promise<void> {
  const { bea, started, turnedOn } = served;
  psql(`delete from tip_declaration where member_id = '${bea.id}' and created_at >= '${started}'`);
  psql(`delete from tip_payout where member_id = '${bea.id}' and created_at >= '${started}'`);
  psql(`delete from tip_tip where created_at >= '${started}'`);
  psql(`delete from attendance_break where record_id in (select id from attendance_record where member_id = '${bea.id}' and clock_in_at >= '${started}')`);
  psql(`delete from attendance_record where member_id = '${bea.id}' and clock_in_at >= '${started}'`);
  cleanSales();
  cleanInventory();
  restoreDrawer();
  const { context } = await ownerPage(browser, '/sale/pos');
  await turnOffTurnedOn(context, A, turnedOn);
  await context.close();
}

/** `body` sent to `path`, which must take it. */
export async function posted(context: BrowserContext, path: string, body: Record<string, unknown>): Promise<void> {
  const res = await api(context, A, 'POST', path, body);
  expect(res.status, `${path} ${JSON.stringify(res.data)}`).toBeLessThan(300);
}

/** `look` on a desk-sized page of the employee signed in at `path`; her context closed after it. */
export async function asTheEmployee(browser: Browser, path: string, look: (page: Page) => Promise<void>): Promise<void> {
  const context = await browser.newContext({ baseURL: A, viewport: { width: 1440, height: 900 } });
  try {
    const page = await context.newPage();
    await login(page, A, path, EMPLOYEE);
    await look(page);
  } finally {
    await context.close();
  }
}

/** Tips → Tip pooling at a desk, the owner signed in, on its `view`: what is on screen. */
export async function openTipPooling(page: Page, view: 'rules' | 'preview' = 'rules'): Promise<Locator> {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, A, '/tip/split');
  const screen = shown(page);
  if (view === 'preview') await screen.locator('[data-testid=tip-split-view-preview]').click();
  return screen;
}

/** What a spec of the split made since it `started`: its members' payouts and working days, the days approved, the
 *  tips, the rules and the team named `tag…`, sales and products. */
export interface SplitSpec {
  tag: string;
  started: string;
  members: string[];
  turnedOn: string[];
}

/** A sale of `name` charged by card for `member`, with a card tip of `amount` cents left for them. */
export async function saleWithTip(context: BrowserContext, product: { name: string; sku: string }, member: string, amount: number): Promise<SaleOut> {
  const { sku } = await createProduct(context, { ...product, price: 4000 });
  const sale = await chargeByApi(context, { lines: [{ product: sku, quantity: '1' }], payments: [{ method: 'card' }], staff_id: member });
  await posted(context, '/tip/tips', { sale: sale.number, method: 'card', amount });
  return sale;
}

/** All a spec of the split made, gone, and the drawer and the apps back as it found them. */
export async function splitSpecGone(browser: Browser, spec: SplitSpec): Promise<void> {
  const { turnedOn } = spec;
  const named = `select id from tip_rule where name like '${spec.tag}%'`;
  const members = spec.members.map((id) => `'${id}'`).join(', ');
  psql(
    [
      `delete from tip_payout where member_id in (${members}) and created_at >= '${spec.started}'`,
      `delete from tip_poolshare where pool_id in (select id from tip_pool where created_at >= '${spec.started}')`,
      `delete from tip_pool where created_at >= '${spec.started}'`,
      `delete from tip_tip where created_at >= '${spec.started}'`,
      `delete from tip_ruletipout where rule_id in (${named})`,
      `delete from tip_rulerole where rule_id in (${named})`,
      `delete from tip_rule where name like '${spec.tag}%'`,
      `delete from attendance_break where record_id in (select id from attendance_record where member_id in (${members}))`,
      `delete from attendance_record where member_id in (${members})`,
    ].join('; '),
  );
  cleanSales();
  cleanInventory();
  staffCleanUp(spec.tag);
  restoreDrawer();
  const { context } = await ownerPage(browser, '/sale/pos');
  await turnOffTurnedOn(context, A, turnedOn);
  await context.close();
}
