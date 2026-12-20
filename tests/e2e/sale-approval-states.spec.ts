// flow: SALE-F30
// flow: SALE-F31
// flow: BASE-F84
// A cashier without voids (apps/sale/WORKBOOK.md SALE-F30 and F31; base/WORKBOOK.md BASE-F84): the owner gives the
// employee a role of the business that says no to voids and leaves refunds to approval. «Void» is refused before it
// begins, with no window and no PIN, and the hub refuses it too; the «Refund» window says a manager will have to approve
// it, for as long as it is open, and the owner approves it with their PIN. The role changes with the screen open and the
// till follows it without a reload: with approval, the window opens and says so; back to no, the window already open is
// refused and asks nobody. Screenshots of the notices in the three viewports.
import { expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import { THREE_SIZES } from './page-on-view';
import { psql, usernamesOf } from './psql';
import { EMPLOYEE } from './saas-sign-in';
import { A } from './stack';
import { approvalDialog, ownerApproves } from './approval-helpers';
import { createProduct } from './inventory-helpers';
import { cashierWithOwnRole, findSale, giveRole, leaveOwnRole, opened, ownRole, refundAll, roleSays, saleRow } from './sale-approval-helpers';
import { chargeByApi, type SaleOut, stamp } from './sale-helpers';
import { rowAction } from './service-helpers';
import { toasts, toastSaying } from './toast-helpers';
import { discardChanges } from './unsaved-back-helpers';

const SKU = `E2E-STA-${stamp()}`;
const NO_VOID = /Your role does not let you void a sale|Tu rol no permite anular una venta/;
const VOID_WITH_APPROVAL = /A manager will have to approve this void|Un encargado tendrá que aprobar esta anulación/;
const REFUND_WITH_APPROVAL = /A manager will have to approve this refund|Un encargado tendrá que aprobar esta devolución/;

test.describe.configure({ mode: 'serial' });

const bench = ownRole();
let toVoid: SaleOut;
let toRefund: SaleOut;

const says = (state: 'on' | 'approval' | 'off') => roleSays(bench, { 'sale.void_sale': state });
const statusOf = async (sale: SaleOut): Promise<string> =>
  (await api<{ status: string }>(opened(bench.owner).context, A, 'GET', `/sale/sales/detail?sale_id=${sale.id}`)).data.status;
const voidWindow = (page: Page) => page.locator('ion-modal[data-testid=sale-void]');
const refundWindow = (page: Page) => page.locator('ion-modal[data-testid=sale-refund]');

test.beforeAll(async ({ browser }) => {
  await cashierWithOwnRole(bench, browser, 'Cashier without voids', { 'sale.void_sale': 'off', 'sale.refund_sale': 'approval' });
  await createProduct(opened(bench.owner).context, { name: 'E2E Approval states', sku: SKU, price: 450, tax_category_key: 'product.generic' });
  const till = opened(bench.cashier).context;
  toVoid = await chargeByApi(till, { lines: [{ product: SKU }], payments: [{ method: 'card' }] });
  toRefund = await chargeByApi(till, { lines: [{ product: SKU }], payments: [{ method: 'card' }] });
  await giveRole(bench, bench.role);
});

test.afterAll(() => leaveOwnRole(bench));

test('SALE-F30: the role says no to voids: the till tells it before it begins, and the hub refuses it with nobody asked', async () => {
  const { page, context } = opened(bench.cashier);
  await findSale(page, toVoid);
  for (const size of THREE_SIZES) {
    await page.setViewportSize(size);
    await rowAction(page, 'sales-table', toVoid.id, 'void');
    await expect(toastSaying(page, NO_VOID)).toBeVisible();
    await expect(voidWindow(page)).toBeHidden();
    await capture(page, `sale-approval-states-no-${size.label}`);
  }
  await page.setViewportSize({ width: 1280, height: 860 });

  const answer = await api<{ error: { code: string; approval?: unknown } }>(context, A, 'POST', '/sale/sales/void', {
    sale_id: toVoid.id,
    reason: 'e2e not mine to void',
  });
  expect([answer.status, answer.data.error.code, answer.data.error.approval]).toEqual([403, 'permission_denied', undefined]);
  expect(await statusOf(toVoid)).toBe('completed');
});

test('SALE-F31: the role refunds with approval: the window says so while it is open, and the owner approves it', async () => {
  const { page } = opened(bench.cashier);
  await findSale(page, toRefund);
  const modal = refundWindow(page);
  const notice = modal.getByTestId('refund-approval');
  for (const size of THREE_SIZES) {
    await page.setViewportSize(size);
    await rowAction(page, 'sales-table', toRefund.id, 'refund');
    await expect(modal.locator('[data-testid=refund-propose-all]')).toBeVisible();
    await expect(notice).toHaveText(REFUND_WITH_APPROVAL);
    await expect(notice).toBeInViewport({ ratio: 1 });
    await capture(page, `sale-approval-states-approval-${size.label}`);
    if (size.label === THREE_SIZES[THREE_SIZES.length - 1].label) break;
    await modal.locator('[data-testid=sale-refund-close]').click();
    await expect(modal).toBeHidden();
  }
  await refundAll(page, toRefund);
  await expect(approvalDialog(page).getByTestId('approval-action')).toHaveText(/^(Approving: Refund a sale|Se aprueba: Devolver una venta)$/);
  await ownerApproves(page);
  await expect(modal).toBeHidden();
  await expect.poll(() => statusOf(toRefund)).toBe('refunded');
  await expect(saleRow(page, toRefund)).toContainText(/Refunded|Devuelta/);
});

test('BASE-F84: the till follows the role with the screen open, and an open window is refused once it says no', async () => {
  const { page } = opened(bench.cashier);
  await page.setViewportSize({ width: 1280, height: 860 });
  await findSale(page, toVoid);
  await page.evaluate(() => Object.assign(window, { e2eStillHere: true }));

  await says('approval');
  await expect(async () => {
    await rowAction(page, 'sales-table', toVoid.id, 'void');
    await expect(voidWindow(page)).toBeVisible({ timeout: 2000 });
  }).toPass();
  const notice = voidWindow(page).getByTestId('void-approval');
  // «Void» pressed while the role still said no left its refusal on screen: gone, the captures show the window whole.
  await expect(toasts(page)).toHaveCount(0);
  for (const size of THREE_SIZES) {
    await page.setViewportSize(size);
    await expect(notice).toHaveText(VOID_WITH_APPROVAL);
    await expect(notice).toBeInViewport({ ratio: 1 });
    await capture(page, `sale-approval-states-void-${size.label}`);
  }
  await page.setViewportSize({ width: 1280, height: 860 });
  await voidWindow(page).locator('[data-testid=sale-void-reason] textarea').fill('e2e role changed');
  await expect(notice).toBeVisible();

  await says('off');
  await expect(notice).toHaveCount(0);
  await voidWindow(page).locator('[data-testid=sale-void-submit]').click();
  await expect(voidWindow(page).getByTestId('sale-void-error')).toBeVisible();
  await expect(approvalDialog(page)).toHaveCount(0);
  expect(await statusOf(toVoid)).toBe('completed');
  expect(psql(`SELECT count(*) FROM base_approval WHERE requested_by IN (${usernamesOf(EMPLOYEE.email)}) AND operation = 'sale.sale.void'`)).toBe('0');

  await discardChanges(page, () => voidWindow(page).locator('[data-testid=sale-void-cancel]').click());
  await expect(voidWindow(page)).toBeHidden();
  expect(await page.evaluate(() => (window as { e2eStillHere?: boolean }).e2eStillHere)).toBe(true);
});
