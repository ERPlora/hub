// flow: TIP-F08, TIP-F09, TIP-F10 — a waiter and a cook clock in and the waiter's table leaves a tip by card. On Tips →
// Tip pooling the owner creates the floor pool (waiter 1 point, kitchen 0.5, by clocked hours) with a tip-out of 2% of
// the waiter's sales to the kitchen, changes the kitchen's points and deletes a spare rule, asking first; a role already
// in another pool is said under that role until a free one is chosen, in a new rule and in one changed. Once they
// clock out, «Preview» shows today's split, each one's line as the server works it out, and follows a new tip by itself;
// a day with no tips says so. Seen at a phone, an Android tablet and a desk. What this file makes is deleted after it,
// and the drawer and the apps it changed go back as they were.
import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { turnOnMissing } from './app-commands';
import { capture } from './captures';
import { api } from './hub-api';
import { saveSessionForTheSweep } from './login';
import { A } from './stack';
import { localDay, pickDay } from './date-time-fields';
import { createProduct } from './inventory-helpers';
import { chargeByApi, drawerOff, stamp } from './sale-helpers';
import { capturedAtEachSize, THREE_SIZES } from './screen';
import { ownerPage, rowAction } from './service-helpers';
import { pickSelect } from './tax-helpers';
import { openTipPooling, splitSpecGone } from './tip-helpers';

const RUN = stamp();
const TAG = `E2E Split ${RUN}`;
const SKU = `E2E-TIPS-SPLIT-${RUN}`;

interface Rule {
  id: string;
  name: string;
  roles: { role_name: string; points: string }[];
  tip_outs: { from_role_name: string; to_role_name: string; percent: string; base: string }[];
}
interface Preview {
  rows: { member_id: string; total: number; tips: number }[];
  tips: number;
}

const turnedOn: string[] = [];
let started: string;
let sale: { id: string; number: string };
let ana: string;
let carl: string;
const roles: Record<'waiter' | 'kitchen', string> = { waiter: '', kitchen: '' };

async function post<T>(context: BrowserContext, path: string, body: Record<string, unknown>): Promise<T> {
  const res = await api<T>(context, A, 'POST', path, body);
  expect(res.status, `${path} ${JSON.stringify(res.data)}`).toBeLessThan(300);
  return res.data;
}

const rules = async (context: BrowserContext): Promise<Rule[]> =>
  (await api<{ rules: Rule[] }>(context, A, 'GET', '/tip/policy')).data.rules.filter((rule) => rule.name.startsWith(TAG));
const preview = async (context: BrowserContext): Promise<Preview> => (await api<Preview>(context, A, 'GET', '/tip/policy/preview')).data;
/** An amount in cents as the screen writes it, in either language («12.50» or «12,50»). */
const money = (cents: number): RegExp => new RegExp(`${Math.trunc(cents / 100)}[.,]${String(cents % 100).padStart(2, '0')}`);

/** The pixels between the bottom of the part `above` and the top of the part `below` of the rule's window. */
async function gapBetween(page: Page, above: string, below: string): Promise<number> {
  const [upper, lower] = await Promise.all([above, below].map((part) => page.locator(part).boundingBox()));
  return lower!.y - (upper!.y + upper!.height);
}

async function captureForm(page: Page, name: string): Promise<void> {
  for (const size of THREE_SIZES) {
    await page.setViewportSize(size);
    await expect(page.locator('[data-testid=tip-rule-form-name]')).toBeVisible();
    await capture(page, `${name}-${size.width}x${size.height}`);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
}

test.beforeAll(async ({ browser }) => {
  started = new Date().toISOString();
  const { context } = await ownerPage(browser, '/sale/pos');
  await turnOnMissing(context, A, ['tip', 'attendance'], turnedOn);
  await drawerOff(context);
  roles.waiter = (await post<{ id: string }>(context, '/staff/roles', { name: `${TAG} Waiter` })).id;
  roles.kitchen = (await post<{ id: string }>(context, '/staff/roles', { name: `${TAG} Kitchen` })).id;
  ana = (await post<{ id: string }>(context, '/staff/members', { first_name: `${TAG} Ana`, last_name: 'Floor', role_id: roles.waiter })).id;
  carl = (await post<{ id: string }>(context, '/staff/members', { first_name: `${TAG} Carl`, last_name: 'Cook', role_id: roles.kitchen })).id;
  for (const member of [ana, carl]) await post(context, '/attendance/clock_in', { member_id: member });
  const product = await createProduct(context, { name: `E2E Tip split ${RUN}`, sku: SKU, price: 4000 });
  sale = await chargeByApi(context, { lines: [{ product: product.sku, quantity: '1' }], payments: [{ method: 'card' }], staff_id: ana });
  await post(context, '/tip/tips', { sale: sale.number, method: 'card', amount: 600 });
  await context.close();
});

test.afterAll(async ({ browser }) => {
  await splitSpecGone(browser, { tag: TAG, started, members: [ana, carl], turnedOn });
});

test('TIP-F08, TIP-F09: the owner creates the floor pool with its tip-out, changes it and deletes a spare rule', async ({ page }) => {
  const screen = await openTipPooling(page);
  await saveSessionForTheSweep(page.context());
  await expect(screen.locator('[data-testid=tip-split-view]')).toBeVisible();

  await screen.locator('[data-testid=tip-split-rules-add]').click();
  await page.locator('[data-testid=tip-rule-form-name] input').fill(`${TAG} Floor`);
  await pickSelect(page, page.locator('[data-testid=tip-rule-form-role-0]'), `${TAG} Waiter`);
  await page.locator('[data-testid=tip-rule-form-add-role]').click();
  await pickSelect(page, page.locator('[data-testid=tip-rule-form-role-1]'), `${TAG} Kitchen`);
  await page.locator('[data-testid=tip-rule-form-points-1] input').fill('0,5');
  await page.locator('[data-testid=tip-rule-form-add-tip-out]').click();
  await pickSelect(page, page.locator('[data-testid=tip-rule-form-from-0]'), `${TAG} Waiter`);
  await pickSelect(page, page.locator('[data-testid=tip-rule-form-to-0]'), `${TAG} Kitchen`);
  await page.locator('[data-testid=tip-rule-form-percent-0] input').fill('2');
  // Each part of the window stands apart from the one above it.
  expect(await gapBetween(page, '[data-testid=tip-rule-form-name]', 'fieldset:has([data-testid=tip-rule-form-split-hours])')).toBeGreaterThanOrEqual(12);
  expect(await gapBetween(page, 'fieldset[name=roles]', 'fieldset[name=tip_outs]')).toBeGreaterThanOrEqual(12);
  await captureForm(page, 'tip-split-rule-form');
  await page.locator('[data-testid=tip-rule-form-submit]').click();
  await expect(page.locator('[data-testid=tip-rule-form-name]')).toBeHidden();

  const [floor] = await rules(page.context());
  expect([floor.name, floor.roles.map((line) => [line.role_name, line.points])]).toEqual([
    `${TAG} Floor`,
    [
      [`${TAG} Kitchen`, '0.50'],
      [`${TAG} Waiter`, '1.00'],
    ],
  ]);
  expect(floor.tip_outs.map((line) => [line.from_role_name, line.to_role_name, line.percent, line.base])).toEqual([
    [`${TAG} Waiter`, `${TAG} Kitchen`, '2.00', 'sales'],
  ]);
  const row = screen.locator(`[data-testid=tip-split-rules-row][data-id="${floor.id}"]`).first();
  await expect(row).toContainText(`${TAG} Kitchen 0`);

  // The kitchen's points, changed.
  await rowAction(page, 'tip-split-rules', floor.id, 'edit');
  await expect(page.locator('[data-testid=tip-rule-form-points-0] input')).toHaveValue(/^0[.,]5$/);
  await page.locator('[data-testid=tip-rule-form-points-0] input').fill('1');
  await page.locator('[data-testid=tip-rule-form-submit]').click();
  await expect(page.locator('[data-testid=tip-rule-form-name]')).toBeHidden();
  await expect.poll(async () => (await rules(page.context()))[0].roles.map((line) => line.points)).toEqual(['1.00', '1.00']);

  // A spare rule, deleted after asking.
  const spare = await post<Rule>(page.context(), '/tip/rules', {
    name: `${TAG} Spare`,
    tip_outs: [{ from_role_id: roles.kitchen, to_role_id: roles.waiter, percent: '1' }],
  });
  await expect(screen.locator(`[data-testid=tip-split-rules-row][data-id="${spare.id}"]`).first()).toBeVisible();
  await capturedAtEachSize(page, 'tip-split-rules', 'tip-split-rules-row');
  await rowAction(page, 'tip-split-rules', spare.id, 'delete');
  const asked = page.locator('.ep-confirm-dialog').last();
  await expect(asked).toContainText(`${TAG} Spare`);
  await asked.getByRole('button', { name: /^(Delete|Borrar)$/ }).click();
  await expect(screen.locator(`[data-testid=tip-split-rules-row][data-id="${spare.id}"]`)).toHaveCount(0);
  expect((await rules(page.context())).map((rule) => rule.name)).toEqual([`${TAG} Floor`]);
});

test('TIP-F10: the preview of today follows a new tip by itself, and a day without tips says so', async ({ page }) => {
  const screen = await openTipPooling(page);
  // The pool goes by clocked hours, which run on while a working day is open: the two are closed first, or the screen and
  // the server, asked a moment apart, would each split it by its own seconds.
  for (const member of [ana, carl]) await post(page.context(), '/attendance/clock_out', { member_id: member });
  await screen.locator('[data-testid=tip-split-view-preview]').click();

  const before = await preview(page.context());
  const line = (member: string) => before.rows.find((row) => row.member_id === member)!;
  await expect(screen.locator('[data-testid=tip-split-preview-row]', { hasText: `${TAG} Ana` }).first()).toContainText(money(line(ana).total));
  await expect(screen.locator('[data-testid=tip-split-preview-row]', { hasText: `${TAG} Carl` }).first()).toContainText(money(line(carl).total));
  await expect(screen.locator('[data-testid=tip-split-preview-figure-tips]')).toContainText(money(before.tips));
  await capturedAtEachSize(page, 'tip-split-preview', 'tip-split-preview-row');

  await post(page.context(), '/tip/tips', { sale: sale.number, method: 'cash', amount: 250 });
  await expect(screen.locator('[data-testid=tip-split-preview-figure-tips]')).toContainText(money(before.tips + 250));

  await pickDay(page, screen.locator('[data-testid=tip-split-preview-day]'), localDay(-60));
  await expect(screen.locator('[data-testid=tip-split-preview-empty]')).toContainText(/That day has no tips\.|Ese día no tiene propinas\./);
  await capturedAtEachSize(page, 'tip-split-preview-empty', 'tip-split-preview-empty');
});

test('TIP-F08: a role already in a pool is said under its role, and choosing a free one takes the reason away', async ({ page }) => {
  const screen = await openTipPooling(page);
  const pooled = await post<{ id: string }>(page.context(), '/staff/roles', { name: `${TAG} Pooled` });
  await post(page.context(), '/staff/roles', { name: `${TAG} Free` });
  const taken = await post<Rule>(page.context(), '/tip/rules', { name: `${TAG} Taken`, roles: [{ role_id: pooled.id }] });
  const role = page.locator('[data-testid=tip-rule-form-role-0]');
  const banner = page.locator('[data-testid=tip-rule-form-error]');
  const refusedThenFixed = async () => {
    await page.locator('[data-testid=tip-rule-form-submit]').click();
    await expect(role).toHaveClass(/ion-invalid/);
    await expect(role.locator('.error-text')).toHaveText(/That role is already in a pool\.|Ese puesto ya está en un bote\./);
    await expect(banner).toHaveCount(0);
    await pickSelect(page, role, `${TAG} Free`);
    await expect(role).not.toHaveClass(/ion-invalid/);
    await expect(banner).toHaveCount(0);
    await page.locator('[data-testid=tip-rule-form-submit]').click();
    await expect(page.locator('[data-testid=tip-rule-form-name]')).toBeHidden();
  };

  await screen.locator('[data-testid=tip-split-rules-add]').click();
  await page.locator('[data-testid=tip-rule-form-name] input').fill(`${TAG} Bar pool`);
  await pickSelect(page, role, `${TAG} Pooled`);
  await page.locator('[data-testid=tip-rule-form-submit]').click();
  await expect(role).toHaveClass(/ion-invalid/);
  await captureForm(page, 'tip-split-rule-in-a-pool');
  await refusedThenFixed();
  const created = (await rules(page.context())).find((rule) => rule.name === `${TAG} Bar pool`)!;
  expect(created.roles.map((line) => line.role_name)).toEqual([`${TAG} Free`]);

  await rowAction(page, 'tip-split-rules', created.id, 'edit');
  await pickSelect(page, role, `${TAG} Pooled`);
  await refusedThenFixed();
  expect((await rules(page.context())).find((rule) => rule.id === created.id)!.roles.map((line) => line.role_name)).toEqual([`${TAG} Free`]);

  for (const rule of [created, taken]) await post(page.context(), '/tip/rules/delete', { id: rule.id });
});
