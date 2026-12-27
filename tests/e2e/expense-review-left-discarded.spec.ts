// flow: EXPENSE-F04 EXPENSE-F07
// A correction of an expense discarded on the way out through «Mis apps» is gone when that expense is opened again: Ionic
// keeps the review of the expense under the screens opened after it, and opening the same expense again shows that same
// page. So is a correction left under the next expense of the queue, once the review is left from that one: Ionic tells
// the page under it nothing. Discarding the expense on top goes to the list, which asks for the correction under it:
// «Keep editing» goes back to it. As the owner of `a`, in Spanish, at the fleet's three sizes. The expenses carry the
// run's key and go away around the file.
import { expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { expenseToReview, forgetExpenses } from './expense-helpers';
import { appsOnForTheFile } from './local-owner-apps';
import { saveSessionForTheSweep, signedInSpanish } from './login';
import { FLEET_SIZES, shown } from './page-on-view';
import { openInside } from './router';
import { askedQuestion, discardedOnTheWayOut, QUESTION } from './unsaved-back-helpers';

const RUN = `left-${Date.now()}`;
const keyOf = (label: string) => `${RUN}-${label}`;
const supplierOf = (label: string) => `Descartado ${RUN} ${label}`;
const LABELS = FLEET_SIZES.map((size) => `${size.width}x${size.height}`);

appsOnForTheFile(['expense']);
test.beforeAll(() => LABELS.forEach((label) => expenseToReview(keyOf(label), 'invoice', supplierOf(label))));
const over: string[] = [];
test.afterAll(() => forgetExpenses([...LABELS.map(keyOf), ...over]));

const supplierField = (page: Page) => shown(page).locator('[data-testid=expense-form-supplier] input');

/** From the list of Expenses, the review of the expense of `supplier`. */
async function openExpense(page: Page, supplier: string): Promise<void> {
  await shown(page).locator('[data-testid=expense-table-row]', { hasText: supplier }).click();
  await expect(page).toHaveURL(/\/expense\/expenses\/[0-9a-f-]{36}$/);
}

/** From the review on view, by the queue's arrows, to the expense after it, or before it when it is the last. */
async function toAnotherOfTheQueue(page: Page): Promise<void> {
  const from = page.url();
  const next = shown(page).getByTestId('expense-review-next');
  await expect(shown(page).getByTestId('expense-review-position')).toBeVisible();
  const last = await next.evaluate((button) => (button as HTMLElement & { disabled: boolean }).disabled);
  await (last ? shown(page).getByTestId('expense-review-previous') : next).click();
  await expect(page).not.toHaveURL(from);
}

for (const [n, size] of FLEET_SIZES.entries()) {
  const label = LABELS[n];

  test(`EXPENSE-F04 a correction discarded on the way out is gone when the expense is opened again, at ${label}`, async ({ browser }) => {
    test.setTimeout(180_000);
    const supplier = supplierOf(label);
    const { context, page } = await signedInSpanish(browser, size, `/expense/expenses?search=${encodeURIComponent(supplier)}`);
    await saveSessionForTheSweep(context);
    await openExpense(page, supplier);
    await expect(supplierField(page)).toHaveValue(supplier);
    await supplierField(page).fill('Endesa');

    await discardedOnTheWayOut(page, 'Gastos');
    await page.waitForURL(/\/expense\/expenses(\?.*)?$/);
    await openExpense(page, supplier);

    await expect(supplierField(page)).toHaveValue(supplier);
    await capture(page, `expense-review-after-discard-${label}`);
    await context.close();
  });

  test(`EXPENSE-F04 a correction left under the next expense of the queue is gone once Expenses is left from that one, at ${label}`, async ({ browser }) => {
    test.setTimeout(180_000);
    const supplier = supplierOf(label);
    const { context, page } = await signedInSpanish(browser, size, `/expense/expenses?search=${encodeURIComponent(supplier)}`);
    await openExpense(page, supplier);
    await supplierField(page).fill('Endesa');
    await toAnotherOfTheQueue(page);

    await discardedOnTheWayOut(page, 'Gastos');
    await page.waitForURL(/\/expense\/expenses(\?.*)?$/);
    await openExpense(page, supplier);

    await expect(supplierField(page)).toHaveValue(supplier);
    await capture(page, `expense-review-under-another-after-discard-${label}`);
    await context.close();
  });

  test(`EXPENSE-F07 discarding an expense over a correction not saved asks for it, and «Keep editing» goes back to it, at ${label}`, async ({ browser }) => {
    test.setTimeout(180_000);
    const supplier = supplierOf(label);
    const key = `${keyOf(label)}-over`;
    over.push(key);
    const id = expenseToReview(key, 'invoice', `Encima ${key}`);
    const { context, page } = await signedInSpanish(browser, size, `/expense/expenses?search=${encodeURIComponent(supplier)}`);
    await openExpense(page, supplier);
    const corrected = new URL(page.url()).pathname;
    await supplierField(page).fill('Endesa');
    await openInside(page, `/expense/expenses/${id}`);
    await expect(supplierField(page)).toHaveValue(`Encima ${key}`);

    await shown(page).getByTestId('expense-discard').click();
    const discard = page.locator('.ep-confirm-dialog').last().getByRole('button', { name: 'Descartar', exact: true });
    const asked = await askedQuestion(page, () => discard.click(), 'the correction under it', QUESTION);
    await capture(page, `expense-discarded-over-correction-asks-${label}`);
    await asked.locator('.ep-form-modal__cancel').click();

    await expect(page).toHaveURL(new RegExp(`${corrected}$`));
    await expect(supplierField(page)).toHaveValue('Endesa');
    await capture(page, `expense-discarded-back-to-correction-${label}`);
    await context.close();
  });
}
