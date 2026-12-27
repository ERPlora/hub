// flow: EXPENSE-F07, EXPENSE-F10, CUSTOMER-F07, PRICING-F16 — a record opened from its list and removed there (an expense
// discarded, a customer deleted, a price list deleted) goes back to that list as it was left: its period, its filters and
// its search, as the bar's Back leaves it. Reviewing documents just uploaded, the list is on «All dates» and «To review»:
// the documents still without a date only show there, so the month of a bare list would hide them as if gone too.
import { expect, type Page, test } from '@playwright/test';

import { cleanUp, createCard, e2eName, inputOf, rowNamed } from './customer-helpers';
import { expenseToReview } from './expense-helpers';
import { appsOnForTheFile } from './local-owner-apps';
import { login, saveSessionForTheSweep } from './login';
import { FLEET_SIZES, shown } from './page-on-view';
import { cleanPricing, deleteFromDetail, newList, stamp } from './pricing-helpers';
import { psql } from './psql';
import { A } from './stack';

// A failed test restarts the worker, and this file with it: what it made is found again by the name every run shares.
const PREFIX = 'removed-back';
const RUN = `${PREFIX}-${Date.now()}`;

appsOnForTheFile(['invoice', 'expense', 'customer', 'pricing']);
test.afterAll(() => {
  psql(`delete from expense_expense where file_key like 'e2e/${PREFIX}-%'`);
  cleanUp();
  cleanPricing();
});

/** A document to review that could not be read: no date, so only «All dates» shows it. */
function undated(label: string): string {
  const key = `${RUN}-${label}`;
  const id = expenseToReview(key, 'invoice', `Sin fecha ${key}`);
  psql(`update expense_expense set issue_date = null where id = '${id}'`);
  return `Sin fecha ${key}`;
}

const expenseRow = (page: Page, supplier: string) => shown(page).locator('[data-testid=expense-table-row]', { hasText: supplier });

/** The address of the page, with its query, once it is on `path`. */
async function landedOn(page: Page, path: string): Promise<URLSearchParams> {
  await page.waitForURL((url) => url.pathname === path);
  return new URL(page.url()).searchParams;
}

async function discard(page: Page): Promise<void> {
  await shown(page).getByTestId('expense-discard').click();
  await page.locator('.ep-confirm-dialog').last().getByRole('button', { name: /^(Discard|Descartar)$/ }).click();
}

for (const size of FLEET_SIZES) {
  test(`At ${size.width}, EXPENSE-F07 from «To review» on «All dates»: discarded, back to it with the others still on view`, async ({ page }) => {
    await page.setViewportSize(size);
    const kept = undated(`kept-${size.width}`);
    const gone = undated(`gone-${size.width}`);
    await login(page, A, `/expense/expenses?period=all&status=to_review&search=${encodeURIComponent(RUN)}`);
    await expenseRow(page, gone).click();
    await expect(page).toHaveURL(/\/expense\/expenses\/[0-9a-f-]{36}$/);
    await discard(page);
    const query = await landedOn(page, '/expense/expenses');
    expect([query.get('period'), query.get('status'), query.get('search')]).toEqual(['all', 'to_review', RUN]);
    await expect(expenseRow(page, kept)).toBeVisible();
    await expect(expenseRow(page, gone)).toHaveCount(0);
  });
}

test('EXPENSE-F07 past the arrows of the review: the next document discarded, back to the list it was opened from', async ({ page }) => {
  await page.setViewportSize(FLEET_SIZES[0]);
  const second = undated('queue-older');
  const first = undated('queue-newer');
  await login(page, A, `/expense/expenses?period=all&status=to_review&search=${encodeURIComponent(`${RUN}-queue`)}`);
  await expenseRow(page, first).click();
  await shown(page).getByTestId('expense-review-next').click();
  await expect(shown(page).locator('[data-testid=expense-form-supplier] input')).toHaveValue(second);
  await discard(page);
  const query = await landedOn(page, '/expense/expenses');
  expect([query.get('period'), query.get('status'), query.get('search')]).toEqual(['all', 'to_review', `${RUN}-queue`]);
  await expect(expenseRow(page, first)).toBeVisible();
  await expect(expenseRow(page, second)).toHaveCount(0);
});

for (const size of FLEET_SIZES) {
  test(`At ${size.width}, CUSTOMER-F07 from a search of the list: deleted, back to the list with its search`, async ({ page, context }) => {
    await page.setViewportSize(size);
    await login(page, A, '/customer/customers');
    await saveSessionForTheSweep(context);
    const name = e2eName(`Back ${size.width}`);
    const card = await createCard(context, { name });
    await page.goto(`${A}/customer/customers?search=${encodeURIComponent(name)}`);
    await rowNamed(page, 'customer-list', name).click();
    await page.waitForURL(new RegExp(`/customer/customers/${card.id}$`));
    await shown(page).locator('[data-testid=customer-detail-delete]').click();
    await page.locator('ion-modal[data-testid=customer-delete-confirm] [data-testid=customer-delete-confirm-submit]').click();
    expect((await landedOn(page, '/customer/customers')).get('search')).toBe(name);
    await expect(inputOf(shown(page), 'customer-list-search')).toHaveValue(name);
    await expect(rowNamed(page, 'customer-list', name)).toHaveCount(0);
  });
}

for (const size of FLEET_SIZES) {
  test(`At ${size.width}, PRICING-F16 from a search of Price lists: deleted, back to Price lists with its search`, async ({ page }) => {
    await page.setViewportSize(size);
    await login(page, A, '/pricing/lists');
    const list = await newList(page, stamp(), `BACK${size.width}`);
    await page.goto(`${A}/pricing/lists?search=${encodeURIComponent(list.code)}`);
    // Its row by id: the code is one of the columns a narrower table folds away.
    await shown(page).locator(`[data-testid=pricing-lists-row][data-id="${list.id}"]`).click();
    await page.waitForURL(new RegExp(`/pricing/lists/${list.id}$`));
    await deleteFromDetail(page);
    expect((await landedOn(page, '/pricing/lists')).get('search')).toBe(list.code);
    await expect(shown(page).locator('[data-testid=pricing-lists-search] input')).toHaveValue(list.code);
    await expect(shown(page).locator(`[data-testid=pricing-lists-row][data-id="${list.id}"]`)).toHaveCount(0);
  });
}
