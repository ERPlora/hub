// flow: SALE-F20
// flow: BASE-F84
// ⊗ «Void this item» on a dish already sent to the kitchen, in the till of a cashier, as their role says (apps/sale/
// WORKBOOK.md SALE-F20; base/WORKBOOK.md BASE-F84), told before anything opens just as Sales tells «Void»: a role of the
// business that says no to voids hears so at once, with no sheet and no PIN, and the hub refuses it too; the basic role
// of the invitation opens the sheet, which says a manager will have to approve it, and the owner approves it with their
// PIN on the cashier's device; a role that voids opens the sheet, says nothing about a manager and voids it by itself.
// Screenshots of the refusal and of both sheets in the three viewports.
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { approvalDialog, ownerApproves } from './approval-helpers';
import { capture } from './captures';
import { api } from './hub-api';
import { createProduct, type Product } from './inventory-helpers';
import { shown, THREE_SIZES } from './page-on-view';
import { cashierWithOwnRole, giveRole, leaveOwnRole, opened, ownRole, roleSays } from './sale-approval-helpers';
import { openTillCart, stamp } from './sale-helpers';
import { A } from './stack';
import { toastSaying } from './toast-helpers';

const RUN = stamp();
const NO_VOID = /^(Your role does not let you void an item already sent\. Ask a manager to do it\.|Tu rol no permite anular un artículo ya enviado\. Pídeselo a un encargado\.)$/;
const WITH_APPROVAL = /^(A manager will have to approve this void\.|Un encargado tendrá que aprobar esta anulación\.)$/;
const SENT_HINT = /^(It was already sent to the kitchen\. It comes off the check and the reason is kept\.|Ya se envió a cocina\. Sale de la cuenta y se guarda el motivo\.)$/;
const APPROVING = /^(Approving: Void an item already sent to the kitchen|Se aprueba: Anular un artículo ya enviado a cocina)$/;

test.describe.configure({ mode: 'serial' });

const bench = ownRole();
let dish: Product;

interface Check {
  id: string;
  lines: { id: string; name: string; fired_at: string | null }[];
}

async function posts<T>(context: BrowserContext, path: string, body: Record<string, unknown>, status = 200): Promise<T> {
  const answer = await api<T>(context, A, 'POST', path, body);
  expect(answer.status, `${path} ${JSON.stringify(answer.data)}`).toBe(status);
  return answer.data;
}

const checkOf = async (id: string): Promise<Check> =>
  (await api<Check>(opened(bench.owner).context, A, 'GET', `/sale/orders/detail?order_id=${id}`)).data;
const voidSheet = (page: Page): Locator => page.locator('ion-modal[data-testid=pos-void]');

/** A check of the cashier's own with the run's dish already sent to the kitchen: the check and its sent line. */
async function sentCheck(): Promise<{ check: Check; line: Check['lines'][number] }> {
  const { context } = opened(bench.cashier);
  const check = await posts<Check>(context, '/sale/orders', { label: `e2e void access ${RUN}`, lines: [{ product_id: dish.id }] }, 201);
  await posts(context, '/kitchen/tickets/send', { order_id: check.id }, 201);
  const sent = await checkOf(check.id);
  expect(sent.lines.map((l) => !!l.fired_at)).toEqual([true]);
  return { check: sent, line: sent.lines[0] };
}

/** The cashier's till with `check` on it (reloaded, so it reads the role the owner has just given), and ⊗ on `line`.
 *  The check of the case before is forgotten first, as a device that never had it: it would ask what to do with it. */
async function pressVoid(page: Page, check: Check, line: Check['lines'][number]): Promise<void> {
  await page.evaluate(() => localStorage.removeItem('erplora.sale.pos.currentCheck'));
  await page.goto(`${A}/sale/pos?order=${check.id}`);
  await openTillCart(page);
  await shown(page).locator(`[data-testid=pos-line-${line.id}-void]`).click();
}

/** ⊗ pressed on `line` of `check` in the three viewports, with `look` checked in each and the screen captured as
 *  `sale-pos-void-access-<name>-<size>`. */
async function pressedAtEachSize(page: Page, sent: { check: Check; line: Check['lines'][number] }, name: string, look: () => Promise<void>) {
  for (const size of THREE_SIZES) {
    await page.setViewportSize(size);
    await pressVoid(page, sent.check, sent.line);
    await look();
    await capture(page, `sale-pos-void-access-${name}-${size.label}`);
  }
}

/** The sheet gone and the dish off the check, read back from the hub. */
async function expectVoided(page: Page, check: Check): Promise<void> {
  await expect(voidSheet(page)).toBeHidden();
  await expect.poll(async () => (await checkOf(check.id)).lines.length).toBe(0);
}

/** The reason «Sold out» chosen and «Void item» pressed in the open sheet. */
async function voidWithReason(page: Page): Promise<void> {
  await voidSheet(page).locator('[data-testid=pos-void-reason-soldOut]').click();
  await voidSheet(page).locator('[data-testid=pos-void-confirm]').click();
}

test.beforeAll(async ({ browser }) => {
  await cashierWithOwnRole(bench, browser, 'Waiter without voids', { 'sale.void_sale': 'off' });
  dish = await createProduct(opened(bench.owner).context, {
    name: `E2E Void access ${RUN}`,
    sku: `E2E-VAC-${RUN}`,
    price: 650,
    tax_category_key: 'restaurant.food',
  });
});

test.afterAll(() => leaveOwnRole(bench));

test('SALE-F20: a role that says no to voids hears so at ⊗, with no sheet and no PIN, and the hub refuses it too', async () => {
  const { page, context } = opened(bench.cashier);
  await giveRole(bench, bench.role);
  const sent = await sentCheck();
  const { check, line } = sent;
  await pressedAtEachSize(page, sent, 'no', async () => {
    await expect(toastSaying(page, NO_VOID)).toBeVisible();
    await expect(voidSheet(page)).toBeHidden();
    await expect(approvalDialog(page)).toHaveCount(0);
  });
  const answer = await api<{ error: { code: string; approval?: unknown } }>(context, A, 'POST', '/sale/orders/void_line', {
    order_id: check.id,
    line_id: line.id,
    reason: 'e2e not mine to void',
  });
  expect([answer.status, answer.data.error.code, answer.data.error.approval]).toEqual([403, 'permission_denied', undefined]);
  expect((await checkOf(check.id)).lines.map((l) => l.id)).toEqual([line.id]);
});

test('BASE-F84: the basic role opens the sheet, which says a manager will approve it, and the owner approves it with their PIN', async () => {
  const { page } = opened(bench.cashier);
  await giveRole(bench, 'hub_employee');
  const sent = await sentCheck();
  const notice = voidSheet(page).getByTestId('pos-void-approval');
  await pressedAtEachSize(page, sent, 'approval', async () => {
    await expect(voidSheet(page)).toBeVisible();
    await expect(notice).toHaveText(WITH_APPROVAL);
    await expect(notice).toBeInViewport({ ratio: 1 });
  });
  await voidWithReason(page);
  await expect(approvalDialog(page).getByTestId('approval-action')).toHaveText(APPROVING);
  await ownerApproves(page);
  await expectVoided(page, sent.check);
});

test('SALE-F20: a role that voids opens the sheet with nothing about a manager and voids it by itself', async () => {
  const { page } = opened(bench.cashier);
  await roleSays(bench, { 'sale.void_sale': 'on' });
  await giveRole(bench, bench.role);
  const sent = await sentCheck();
  await pressedAtEachSize(page, sent, 'allowed', async () => {
    await expect(voidSheet(page)).toBeVisible();
    await expect(voidSheet(page).getByTestId('pos-void-hint')).toHaveText(SENT_HINT);
    await expect(voidSheet(page).getByTestId('pos-void-approval')).toHaveCount(0);
  });
  await voidWithReason(page);
  await expect(approvalDialog(page)).toHaveCount(0);
  await expectVoided(page, sent.check);
});
