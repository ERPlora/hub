// flow: TIP-F02, TIP-F06, TIP-F11, TIP-F12 — today's distribution is approved and part of it paid out, so the day can no
// longer be reopened, and the till goes on: a coffee charged by card with a tip opens its receipt with nothing to say,
// and the tip waits under «To pay» for whoever served it. On Tips → Tips the tip of the approved distribution offers
// neither «Adjust» nor «Void»; the later one offers both. Seen at a phone, an Android tablet and a desk. What this file
// makes is deleted after it, and the drawer, the settings and the apps go back as they were.
import { type BrowserContext, expect, test } from '@playwright/test';

import { api } from './hub-api';
import { login, saveSessionForTheSweep } from './login';
import { shown } from './page-on-view';
import { A } from './stack';
import { localDay } from './date-time-fields';
import { createProduct, type Product } from './inventory-helpers';
import { chargeByApi, drawerOff, stamp } from './sale-helpers';
import { capturedAtEachSize } from './screen';
import { offersRowAction, ownerPage } from './service-helpers';
import { turnOnMissing } from './app-commands';
import {
  askForTips,
  chargeWithTip,
  newestTip,
  type PayMethod,
  payMethods,
  posted,
  splitSpecGone,
  type TipSettings,
} from './tip-helpers';

const RUN = stamp();
const TAG = `E2E Late tip ${RUN}`;

const turnedOn: string[] = [];
let started: string;
let ana: string;
let product: Product;
let methods: PayMethod[];
let before: TipSettings;
let sharedOut: string;

const tipsPaidTo = async (context: BrowserContext, member: string) =>
  (await api<{ rows: { pending: number }[] }>(context, A, 'GET', `/tip/payouts/due?member_id=${member}`)).data.rows[0];

test.beforeAll(async ({ browser }) => {
  started = new Date().toISOString();
  const { context, page } = await ownerPage(browser, '/sale/pos');
  await turnOnMissing(context, A, ['tip', 'attendance'], turnedOn);
  before = await askForTips(context, turnedOn, 0);
  await drawerOff(context);
  methods = await payMethods(context);
  const role = (await api<{ id: string }>(context, A, 'POST', '/staff/roles', { name: `${TAG} Waiter` })).data.id;
  ana = (await api<{ id: string }>(context, A, 'POST', '/staff/members', { first_name: `${TAG} Ana`, last_name: 'Gil', role_id: role })).data.id;
  await posted(context, '/attendance/clock_in', { member_id: ana });
  await posted(context, '/attendance/clock_out', { member_id: ana });
  product = await createProduct(context, { name: `E2E Late tip ${RUN}`, sku: `E2E-LATE-TIP-${RUN}`, price: 180 });
  const sale = await chargeByApi(context, { lines: [{ product: product.sku, quantity: '1' }], payments: [{ method: 'card' }], staff_id: ana });
  await posted(context, '/tip/tips', { sale: sale.number, method: 'card', amount: 600 });
  sharedOut = (await newestTip(page)).id;
  await posted(context, '/tip/rules', { name: `${TAG} Floor`, split_by: 'equal', roles: [{ role_id: role, points: '1' }] });
  await posted(context, '/tip/pool/settle', { day: localDay(0) });
  await posted(context, '/tip/payouts', { member_id: ana, amount: 100, way: 'other' });
  await context.close();
});

test.afterAll(async ({ browser }) => {
  const { context } = await ownerPage(browser, '/sale/pos');
  await api(context, A, 'POST', '/tip/settings', { enabled: before.enabled, preselected: before.preselected });
  await context.close();
  await splitSpecGone(browser, { tag: TAG, started, members: [ana], turnedOn });
});

test('TIP-F02: with the day approved and paid out, the tip of a charge is kept, and only it can still be changed', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, A, '/sale/pos');
  await saveSessionForTheSweep(page.context());
  await chargeWithTip(page, { before, turnedOn, opened: new Set(), methods, session: '', product }, { type: 'card', tip: '2' });
  const late = await newestTip(page);
  expect(late).toMatchObject({ method_type: 'card', amount: 200 });
  expect(late.id).not.toBe(sharedOut);

  await posted(page.context(), '/tip/tips/update', { id: late.id, member_id: ana, reason: 'Ana served it' });
  expect(await tipsPaidTo(page.context(), ana)).toMatchObject({ pending: 700 });

  await login(page, A, '/tip/tips');
  await expect(shown(page).locator(`[data-testid=tip-list-row][data-id="${late.id}"]`).first()).toBeVisible();
  expect(await offersRowAction(page, 'tip-list', late.id, 'adjust')).toBe(true);
  expect(await offersRowAction(page, 'tip-list', sharedOut, 'adjust')).toBe(false);
  expect(await offersRowAction(page, 'tip-list', sharedOut, 'void')).toBe(false);
  await capturedAtEachSize(page, 'tip-late-list', 'tip-list-row');
});
