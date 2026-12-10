// The form windows of the Hub, and the forms a customer's file opens in place, as the specs open them: one way each, so
// a spec that measures a window opens it as the spec of its flow does. Each opener starts on the screen it opens from
// and returns what holds the fields.
import { type Locator, type Page } from '@playwright/test';

import { presentedDialog } from './inventory-helpers';
import { shown } from './page-on-view';
import { rowAction } from './service-helpers';
import { pressBarAction } from './topbar';

/** Presses `testid` on the screen and waits for Ionic to present the window `dialog`. */
const pressFor = (page: Page, testid: string, dialog: string): Promise<Locator> =>
  presentedDialog(page, dialog, () => shown(page).locator(`[data-testid=${testid}]`).click());

/** «New menu» (COMBO-F02), from Menus and combos. */
export const openNewMenu = (page: Page): Promise<Locator> => pressFor(page, 'combo-menus-add', 'combo-menu-form');

/** «New table» (TABLE-F02), from the list of tables. */
export const openNewTable = (page: Page): Promise<Locator> => pressFor(page, 'table-tables-add', 'table-form');

/** «New payment» (PAYMENT-F02), from the list of payments. */
export const openNewPayment = (page: Page): Promise<Locator> => pressFor(page, 'payment-payments-add', 'payment-form');

/** «Rectify» (INVOICE-F08), from the invoice on the screen. */
export const openRectify = (page: Page): Promise<Locator> =>
  presentedDialog(page, 'invoice-rectify', () => pressBarAction(page, 'invoice-document-rectify'));

/** «New role» (BASE-F127), duplicating the employee's role in Employees › Roles. */
export const openNewRole = (page: Page): Promise<Locator> =>
  presentedDialog(page, 'role-new', () => rowAction(page, 'roles', 'hub_employee', 'duplicate'));

/** «Edit supplier» (EXPENSE-F11), found by its tax ID in Expenses › Suppliers. */
export async function openSupplier(page: Page, supplier: { name: string; taxId: string }): Promise<Locator> {
  await shown(page).locator('[data-testid=expense-suppliers-table-search] input').fill(supplier.taxId);
  const row = shown(page).locator('[data-testid=expense-suppliers-table-row]').filter({ hasText: supplier.name }).first();
  return presentedDialog(page, 'expense-supplier-form', () => row.click());
}

/** The window that cancels `ticket` (KITCHEN-F22), found by its label in the list of tickets. */
export async function openTicketCancel(page: Page, ticket: { id: string; label: string }): Promise<Locator> {
  await shown(page).locator('[data-testid=kitchen-tickets-search] input').fill(ticket.label);
  return presentedDialog(page, 'kitchen-tickets-cancel', () => rowAction(page, 'kitchen-tickets', ticket.id, 'cancel'));
}

/** «Spend a session» (SERVICE-F21) of `grantId`, from the sold vouchers of `voucherId` in the list of vouchers. */
export async function openRedeem(page: Page, voucherId: string, grantId: string): Promise<Locator> {
  await rowAction(page, 'service-packages', voucherId, 'grants');
  const sheet = page.locator('ion-modal[data-testid=service-grants]');
  return presentedDialog(page, 'service-grant-redeem', () => rowAction(page, 'service-grants', grantId, 'redeem', sheet));
}

/** «Erase personal data» (CUSTOMER-F16) in the file of `cardId`. */
export async function openErase(page: Page, cardId: string): Promise<Locator> {
  await page.goto(`/customer/customers/${cardId}`);
  await shown(page).locator('[data-testid=customer-detail-erase]').click();
  return shown(page).locator('[data-testid=customer-erase]');
}

/** «Health and allergies» (CUSTOMER-F32) in the file of `cardId`, with the customer's permission and ready to edit. */
export async function openHealth(page: Page, cardId: string): Promise<Locator> {
  await page.goto(`/customer/customers/${cardId}`);
  const health = shown(page).locator('[data-testid=customer-health]');
  await health.locator('[data-testid=customer-health-ask]').click();
  await health.locator('[data-testid=customer-health-confirm]').click();
  await health.locator('[data-testid=customer-health-edit]').click();
  return health;
}
