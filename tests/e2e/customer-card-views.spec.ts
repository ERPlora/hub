// The customer card's tabs in Chrome (CUSTOMER-F03, F19, F23): «Details», «Purchases» and «Orders», one table at a
// time. The card opens on «Details» with no table; each other tab shows its table alone, filling the page at the three
// sizes; the tab is in the address, so a reload opens the same one; and switching tabs adds no step to Back, which
// leaves the card for the list as it was left.
// flow: CUSTOMER-F03
import { expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { backToTheList, cleanUp, createCard, customersReady, e2eName, FLOW_VIEWPORTS, openCardTab, rowNamed, searchList, spanishMobile } from './customer-helpers';
import { login, saveSessionForTheSweep } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';

test.afterAll(() => cleanUp());

/** Three purchases of the card, written as the sale app's notices record them (the e2e stack's worker does not relay them). */
function purchasesOf(cardId: string): void {
  psql(
    `insert into customer_purchase (id, customer_id, sale_id, refund_id, amount, currency, status, recorded_at, void_reason) values ` +
      `(gen_random_uuid(), '${cardId}', gen_random_uuid(), null, 2500, 'EUR', 'confirmed', now() - interval '2 days', ''), ` +
      `(gen_random_uuid(), '${cardId}', gen_random_uuid(), null, 1800, 'EUR', 'confirmed', now() - interval '1 day', ''), ` +
      `(gen_random_uuid(), '${cardId}', gen_random_uuid(), null, 1200, 'EUR', 'voided', now(), 'Wrong item')`,
  );
}

/** How far the page's only table stops above the end of the page, and how many pixels of its rows hide inside it. */
async function theOnlyTable(page: Page, at: string): Promise<void> {
  const tables = shown(page).locator('.data-table');
  await expect(tables, `${at}: one table on the page`).toHaveCount(1);
  const hidden = await tables.evaluate((table) => {
    const rows = table.querySelector('.data-table__scroll');
    return rows ? rows.scrollHeight - rows.clientHeight : 0;
  });
  expect(hidden, `${at}: rows hidden inside the table`).toBeLessThanOrEqual(1);
  const gap = await tables.evaluate((table) => table.closest('ion-content')!.getBoundingClientRect().bottom - table.getBoundingClientRect().bottom);
  expect(gap, `${at}: room left under the table`).toBeLessThanOrEqual(32);
}

test('CUSTOMER-F03: the card opens on «Details»; «Purchases» and «Orders» show their table alone; Back leaves the card', async ({ page, context }) => {
  await login(page, A, '/customer/customers');
  const card = await createCard(context, { name: e2eName('Card tabs'), phone: spanishMobile() });
  purchasesOf(card.id);
  await customersReady(page);
  await searchList(page, 'customer-list', card.name);
  await rowNamed(page, 'customer-list', card.name).click();
  await page.waitForURL(new RegExp(`/customer/customers/${card.id}$`));

  await expect(shown(page).locator('[data-testid=customer-facts]')).toBeVisible();
  await expect(shown(page).locator('[data-testid=customer-detail-view-details]')).toHaveClass(/segment-button-checked/);
  await expect(shown(page).locator('.data-table')).toHaveCount(0);

  await openCardTab(page, 'purchases');
  await expect(shown(page).locator('[data-testid=customer-purchases-row]')).toHaveCount(3);
  await expect(shown(page).locator('[data-testid=customer-facts]')).toHaveCount(0);
  await openCardTab(page, 'orders');
  await expect(shown(page).locator('[data-testid=customer-orders-empty]')).toBeVisible();
  await shown(page).locator('[data-testid=customer-detail-view-details]').click();
  await page.waitForURL(new RegExp(`/customer/customers/${card.id}$`));

  await backToTheList(page, card.name);
});

test('CUSTOMER-F23, F19: each table tab fills the page at the three sizes, and a reload opens the same tab', async ({ page, context }) => {
  await login(page, A, '/customer/customers');
  const card = await createCard(context, { name: e2eName('Card tabs fill'), phone: spanishMobile() });
  purchasesOf(card.id);
  await page.goto(`/customer/customers/${card.id}?view=purchases`);
  await expect(shown(page).locator('[data-testid=customer-purchases-row]')).toHaveCount(3);
  await page.reload();
  await expect(shown(page).locator('[data-testid=customer-detail-view-purchases]')).toHaveClass(/segment-button-checked/);
  await expect(shown(page).locator('[data-testid=customer-purchases-row]')).toHaveCount(3);
  await saveSessionForTheSweep(context);

  for (const view of ['purchases', 'orders'] as const) {
    await page.goto(`/customer/customers/${card.id}?view=${view}`);
    await expect(shown(page).locator(`[data-testid=customer-${view}-row], [data-testid=customer-${view}-empty]`).first()).toBeVisible();
    for (const size of FLOW_VIEWPORTS) {
      await page.setViewportSize({ width: size.width, height: size.height });
      await theOnlyTable(page, `${view} ${size.label}`);
      await capture(page, `CUSTOMER-card-${view}-${size.label}`);
    }
  }
});
