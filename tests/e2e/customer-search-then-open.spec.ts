// flow: CUSTOMER-F02, CUSTOMER-F03 — a customer tapped right after the search changes opens. The list writes its search in
// its address a quarter of a second after the last key; when that write landed while the customer's page was still
// loading, it started another navigation that cancelled the customer's, and the tap was lost. The customer's page is
// held back here, so the search always lands while it loads.
import { expect, test } from '@playwright/test';

import { cleanUp, createCard, customersReady, e2eName, rowNamed, searchList } from './customer-helpers';
import { signedIn } from './flow-helpers';

const PHONE = { width: 390, height: 844 };
const HELD_MS = 1_500;

test.afterAll(() => cleanUp());

test('a customer tapped as the search changes opens, also while their page is still loading', async ({ browser }) => {
  const { context, page } = await signedIn(browser, '/customer/customers', PHONE);
  try {
    const name = e2eName('Search then open');
    const card = await createCard(context, { name });
    await customersReady(page);
    await searchList(page, 'customer-list', name.slice(0, -1));
    await expect(page).toHaveURL(/[?&]search=/);
    let held = 0;
    await page.route('**/CustomerDetailPage.vue*', async (route) => {
      held += 1;
      await new Promise((resolve) => setTimeout(resolve, HELD_MS));
      await route.continue();
    });

    await searchList(page, 'customer-list', name);
    await rowNamed(page, 'customer-list', name).click();
    await page.waitForURL(new RegExp(`/customer/customers/${card.id}$`), { timeout: 10_000 });
    expect(held, 'the customer’s page was held back while the search landed').toBeGreaterThan(0);
  } finally {
    await context.close();
  }
});
