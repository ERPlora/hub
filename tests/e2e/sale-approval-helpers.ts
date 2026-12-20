// Shared steps of the specs where the cashier of Sales needs a manager (SALE-F20, SALE-F30, SALE-F31), over
// approval-helpers.ts: the owner in Sales, the cashier with a role of the business of their own, a sale found there, its
// whole refund filled in and both leaving.
import { type Browser, expect, type Locator, type Page } from '@playwright/test';

import { hostPage } from './login';
import { shown } from './page-on-view';
import { A } from './stack';
import { forgetThePinAndTheApprovals, ownerChoosesPin, type Side } from './approval-helpers';
import { uniqueName, usernameOf } from './business';
import { api } from './hub-api';
import { cleanInventory } from './inventory-helpers';
import { snapshotSeries } from './invoice-helpers';
import { cashiersTill, cleanSales, drawerOff, restoreDrawer, type SaleOut } from './sale-helpers';

/** The owner in Sales, by their username, with the cash drawer off for the run and the numbers of the tickets the card
 *  charges issue, and of the rectifying invoices of their voids, kept for the cleanup to give back. */
export async function ownerAtSales(browser: Browser): Promise<Side & { name: string }> {
  snapshotSeries();
  const owner = await hostPage(browser, A, { next: '/sale/sales' });
  const name = await usernameOf(owner.context);
  await drawerOff(owner.context);
  return { ...owner, name };
}

export const saleRow = (page: Page, sale: SaleOut): Locator => shown(page).locator(`[data-testid=sales-table-row][data-id="${sale.id}"]`);

/** Sales, searched for `sale`'s number, with its row painted. */
export async function findSale(page: Page, sale: SaleOut): Promise<void> {
  await page.goto(`${A}/sale/sales`);
  await shown(page).locator('[data-testid=sales-table-row], [data-testid=sales-empty]').first().waitFor({ state: 'visible' });
  await shown(page).locator('[data-testid=sales-table-search] input').fill(sale.number);
  await expect(saleRow(page, sale)).toBeVisible();
}

/** The refund window, open on `sale`, asked to give it all back. */
export async function refundAll(page: Page, sale: SaleOut): Promise<Locator> {
  const modal = page.locator('ion-modal[data-testid=sale-refund]');
  await expect(modal).toBeVisible();
  await expect(modal.locator(`[data-testid=refund-tender-${sale.payments[0].id}]`)).toBeVisible();
  await modal.locator('[data-testid=refund-propose-all]').click();
  await modal.locator('[data-testid=refund-reason] textarea, [data-testid=refund-reason] input').first().fill('e2e returned');
  await modal.locator('[data-testid=refund-confirm]').click();
  return modal;
}

/** Both leave; the cashier's session is kept for a sweep of what they see when the run asks for it. */
export async function leaveTheTill(cashier: Side | undefined, owner: Side | undefined): Promise<void> {
  if (process.env.E2E_SAVE_STORAGE_STATE) await cashier?.context.storageState({ path: process.env.E2E_SAVE_STORAGE_STATE });
  await cashier?.context.close();
  await owner?.context.close();
}

/** The cashier with a role of the business of their own (BASE-F84) beside the owner in Sales: filled in by
 *  `cashierWithOwnRole` in a `beforeAll` and undone by `leaveOwnRole` in its `afterAll`, which also copes with a
 *  `beforeAll` cut halfway. */
export interface OwnRole {
  owner?: Side & { name: string };
  cashier?: Side;
  /** The role's key, made from the basic role of the invitation. */
  role: string;
  /** The cashier, by their username: whom `giveRole` gives a role. */
  person: string;
}

export const ownRole = (): OwnRole => ({ role: '', person: '' });

/** The side `side`, or a failure saying the `beforeAll` did not open it. */
export function opened<T>(side: T | undefined): T {
  if (!side) throw new Error('beforeAll did not open this side.');
  return side;
}

/** The owner's POST to the hub's API, which has to answer 200. */
export async function ownerPosts<T>(bench: OwnRole, path: string, body: Record<string, unknown>): Promise<T> {
  const answer = await api<T>(opened(bench.owner).context, A, 'POST', path, body);
  expect(answer.status, `${path} ${JSON.stringify(answer.data)}`).toBe(200);
  return answer.data;
}

export const giveRole = (bench: OwnRole, role: string) => ownerPosts(bench, '/roles/assign', { person: bench.person, role });

/** What the cashier's role says to each permission: `on`, `approval` or `off`. */
export const roleSays = (bench: OwnRole, states: Record<string, 'on' | 'approval' | 'off'>) =>
  ownerPosts(bench, '/roles/update', { role: bench.role, states });

/** No PIN nor approval of Sales left; the owner in Sales; a role `name` made from the basic one, saying `states`; the
 *  cashier signed in on a device of their own, still on the basic role (the spec gives the new one with `giveRole`); and
 *  the owner's PIN, chosen once the cashier has entered. */
export async function cashierWithOwnRole(
  bench: OwnRole,
  browser: Browser,
  name: string,
  states: Record<string, 'on' | 'approval' | 'off'>,
): Promise<void> {
  forgetThePinAndTheApprovals('sale');
  bench.owner = await ownerAtSales(browser);
  bench.role = (await ownerPosts<{ key: string }>(bench, '/roles', { based_on: 'hub_employee', name: uniqueName(name) })).key;
  await roleSays(bench, states);
  bench.cashier = await cashiersTill(browser);
  bench.person = await usernameOf(bench.cashier.context);
  await ownerChoosesPin(bench.owner.context);
}

/** The cashier back on the basic role, the role gone, no PIN nor approval of Sales, the run's sales and products gone,
 *  the drawer as it was, and both leaving. */
export async function leaveOwnRole(bench: OwnRole): Promise<void> {
  if (bench.owner && bench.person) await giveRole(bench, 'hub_employee');
  if (bench.owner && bench.role) await ownerPosts(bench, '/roles/delete', { role: bench.role });
  forgetThePinAndTheApprovals('sale');
  cleanSales();
  cleanInventory();
  restoreDrawer();
  await leaveTheTill(bench.cashier, bench.owner);
}
