// flow: BASE-F05, BASE-F92 — the browser's Back (Chrome's on a phone) with the assistant's panel open. On a phone the
// panel covers the screen: Back closes it and the screen under it stays, also on the first page of a visit and after a
// reload that finds it open or once a phone on its side is turned upright; the next press is the usual one. On a tablet or a computer it sits beside the screen, and
// Back changes the screen with the panel open. The installed app's Back is in fix-back-closes-assistant.spec.ts.
import { expect, type Page, test } from '@playwright/test';

import { captureStill, openPanel, panel } from './assistant-panel';
import { browserBack, fromHome, ownerSignedInForTheFile } from './browser-back-helpers';
import { appsOnForTheFile } from './local-owner-apps';
import { login } from './login';
import { FLEET_SIZES, shown } from './page-on-view';
import { openInside } from './router';
import { A } from './stack';
import { untilStill } from './still';

const CUSTOMERS = '/customer/customers';
const PRODUCTS = '/inventory/products';
/** The page the visit comes from, no page of the Hub: a press that leaves the Hub lands on it. */
const BEFORE = 'about:blank';
const [DESK, TABLET, PHONE] = FLEET_SIZES;
/** A phone on its side, wide enough for the panel to sit beside the screen. */
const ON_ITS_SIDE = { width: 844, height: 390 };

appsOnForTheFile(['customer', 'inventory']);
ownerSignedInForTheFile();
test.use({ hasTouch: true });

/** Products, reached from Customers inside the Hub. */
async function productsFromCustomers(page: Page): Promise<void> {
  await login(page, A);
  await fromHome(page, CUSTOMERS);
  await openInside(page, PRODUCTS);
  await expect(page).toHaveURL(`${A}${PRODUCTS}`);
  await expect(shown(page).locator('[data-testid=topbar-back]')).toBeVisible();
  await untilStill(page);
}

/** One press closes the panel and leaves the screen where it was. */
async function backClosesThePanel(page: Page): Promise<void> {
  await untilStill(page);
  await browserBack(page);
  await expect(panel(page)).toBeHidden();
  await expect(page).toHaveURL(`${A}${PRODUCTS}`);
  await untilStill(page);
}

test.describe('on a phone', () => {
  test.use({ viewport: PHONE });

  test('BASE-F92: Back closes the panel and the screen stays; the next one goes back', async ({ page }) => {
    await productsFromCustomers(page);
    await openPanel(page);
    await captureStill(page, 'HUB-4096-ASSISTANT-OPEN-375x667');

    await backClosesThePanel(page);
    await captureStill(page, 'HUB-4096-ASSISTANT-BACK-375x667');

    await browserBack(page);
    await expect(page).toHaveURL(`${A}${CUSTOMERS}`);
  });

  test('BASE-F92: on the first page of a visit, Back closes the panel, also the one a reload finds open', async ({ page }) => {
    await login(page, A);
    await page.goto(BEFORE);
    await page.goto(`${A}${PRODUCTS}`);
    await openPanel(page);
    await backClosesThePanel(page);

    await openPanel(page);
    await page.reload();
    await expect(panel(page)).toBeVisible();
    await backClosesThePanel(page);

    await browserBack(page);
    await expect(page).toHaveURL(BEFORE);
  });

  test('BASE-F92: opened beside the first page with the phone on its side, turned upright, Back closes the panel', async ({ page }) => {
    await login(page, A);
    await page.setViewportSize(ON_ITS_SIDE);
    await page.goto(BEFORE);
    await page.goto(`${A}${PRODUCTS}`);
    await openPanel(page);
    await untilStill(page);

    await page.setViewportSize(PHONE);
    await captureStill(page, 'HUB-4096-ASSISTANT-TURNED-375x667');
    await backClosesThePanel(page);

    await browserBack(page);
    await expect(page).toHaveURL(BEFORE);
  });
});

for (const size of [DESK, TABLET]) {
  const name = `${size.width}x${size.height}`;
  test(`BASE-F92 ${name}: beside the screen the panel stays open and Back changes the screen`, async ({ page }) => {
    await page.setViewportSize(size);
    await productsFromCustomers(page);
    await openPanel(page);
    await untilStill(page);

    await browserBack(page);
    await expect(page).toHaveURL(`${A}${CUSTOMERS}`);
    await expect(panel(page)).toHaveAttribute('data-open', 'true');
    await captureStill(page, `HUB-4096-ASSISTANT-BACK-${name}`);
  });
}
