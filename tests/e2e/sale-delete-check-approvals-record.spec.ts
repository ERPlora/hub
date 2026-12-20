// flow: SALE-F18, BASE-F85
// A manager (the «Manager» role erplora.com gives) deletes from the till's «Open checks» a check with a dish already
// sent to the kitchen: her role lets her, so nobody approves it, and the owner finds it in Employees › Approvals with
// her name, «Their role» and nobody who approved it, as Toast and Lightspeed list every void with who did it. The
// record in Spanish, in the three sizes. `a`'s photo, the check, the product and the row go with the file (`afterAll`).
import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import { hostPage, signedInSpanish } from './login';
import { shown, testid, THREE_SIZES } from './page-on-view';
import { psql, usernamesOf } from './psql';
import { EMPLOYEE } from './saas-sign-in';
import { A } from './stack';
import { keepPhotoOfA, type Member, peopleOfA, type PhotoOfA, sendRoles } from './saas-photo';
import { cleanInventory, createProduct } from './inventory-helpers';
import { cleanSales, stamp } from './sale-helpers';
import { expectInOpenedRow, ONE_LOOK } from './opened-row';

const KEY = 'sale-delete-check-approvals-record';
const SKU = `E2E-DEL-${stamp()}`;
const LABEL = `e2e Mesa 5 ${stamp()}`;
const DELETED = 'Eliminar una cuenta abierta con algo pedido';
/** The rows of the employee's deletes of a check with something on it. */
const fromTheEmployee = (): string => `operation = 'sale.order.void_ordered' AND requested_by IN (${usernamesOf(EMPLOYEE.email)})`;

test.describe.configure({ mode: 'serial' });

let photo: PhotoOfA | undefined;
let members: Member[] = [];
let manager: { context: BrowserContext; page: Page } | undefined;
let owner: { context: BrowserContext; page: Page } | undefined;
let started = '';
let checkId = '';

test.beforeAll(async ({ browser }) => {
  started = psql('SELECT now()::text');
  photo = keepPhotoOfA('e2e_sale_delete_check_photo_before');
  owner = await signedInSpanish(browser, THREE_SIZES[2], '/employees');
  await createProduct(owner.context, { name: 'E2E Plato del día', sku: SKU, price: 1250, tax_category_key: 'product.generic' });
  // She is a person of `a` once she has entered: the photo then makes her a manager, and her session follows it.
  manager = await hostPage(browser, A, { next: '/sale/pos', credentials: EMPLOYEE });
  members = peopleOfA();
  const employee = psql(`select substr(username, 6) from auth_user where email = '${EMPLOYEE.email}'`);
  expect(members.find((member) => member.user_id === employee)?.role).toBe('hub_employee');
  await sendRoles(photo, members, { [employee]: 'hub_manager' });
  const order = await api<{ id: string }>(manager.context, A, 'POST', '/sale/orders', { label: LABEL, lines: [{ product: SKU }] });
  expect(order.status, JSON.stringify(order.data)).toBe(201);
  checkId = order.data.id;
  const fired = await api(manager.context, A, 'POST', '/sale/orders/fire', { order_id: checkId });
  expect(fired.status, JSON.stringify(fired.data)).toBe(200);
});

test.afterAll(async () => {
  await manager?.context.close();
  await owner?.context.close();
  if (started) psql(`DELETE FROM base_approval WHERE ${fromTheEmployee()} AND created_at >= '${started}'`);
  if (photo && members.length) await sendRoles(photo, members, {});
  photo?.putBack();
  cleanSales();
  cleanInventory();
});

test('SALE-F18: the manager deletes a check with a dish sent to the kitchen with no approval', async () => {
  const page = manager!.page;
  await page.goto(`${A}/sale/pos`);
  await shown(page).locator('[data-testid=pos-open-checks]').click();
  const list = shown(page).locator('[data-testid=pos-checks]');
  const row = list.locator(`[data-testid=pos-parked-${checkId}]`);
  await expect(row).toContainText(LABEL);
  const bin = list.locator(`[data-testid=pos-parked-${checkId}-delete]`);

  await bin.click();
  await expect(list.locator(`[data-testid=pos-parked-${checkId}-confirm]`)).toBeVisible();
  await bin.click();

  await expect(row).toHaveCount(0);
  await expect(page.getByTestId('approval-action')).toHaveCount(0);
  expect(psql(`select status from sale_order where id = '${checkId}'`)).toBe('voided');
});

test('BASE-F85: the owner finds it in Approvals with the manager, «Their role» and nobody who approved it', async () => {
  const page = owner!.page;
  const name = psql(`select requested_by_name from base_approval where ${fromTheEmployee()} and created_at >= '${started}'`);
  expect(name, 'one row of the manager since the file started').toMatch(/\S/);
  expect(psql(`select way || ' ' || approved_by_name || '·' from base_approval where ${fromTheEmployee()} and created_at >= '${started}'`)).toBe('role ·');
  const rows = shown(page).locator('[data-testid="approvals-row"]');
  for (const size of THREE_SIZES) {
    await page.setViewportSize(size);
    await page.goto(`${A}/employees#approvals`);
    await page.reload();
    await testid(page, 'approvals-search').locator('input').fill(DELETED);
    await expect(rows.first()).toContainText(DELETED);
    await expectInOpenedRow(page, rows.first(), async (opened) => {
      await expect(opened.getByText(name, { exact: true })).toBeVisible(ONE_LOOK);
      await expect(opened.getByText('Su rol', { exact: true })).toBeVisible(ONE_LOOK);
      await expect(opened.getByTestId('approvals-used')).toHaveText('Hecha', ONE_LOOK);
    });
    await capture(page, `${KEY}-${size.label}`);
  }
});
