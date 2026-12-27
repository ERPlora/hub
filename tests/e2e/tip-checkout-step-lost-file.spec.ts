// flow: SALE-F39, TIP-F02 — after a deploy the open till still asks for the old file of Tips' «Tip» row, which the
// server no longer has: the Charge sheet came without the row and without a word, so the waiter charged without
// offering a tip, until the page was reloaded by hand. Here the server stops serving that file once, as after a deploy:
// «Charge» loads the page again by itself, the check is still on the till, and «Charge» then shows the row. With no
// answer from the server, or with the file still gone in the page loaded again, the sheet says the tip could not load,
// with «Retry», and the check can still be charged; the page never loads again twice for the same file.
import { type Browser, expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { fileOf, gone, markDocument, sameDocument } from './gone-files';
import { login } from './login';
import { FLEET_SIZES, shown } from './page-on-view';
import { openCharge } from './sale-charge-helpers';
import { addToTill, linesOf, openTillCart, stamp } from './sale-helpers';
import { A } from './stack';
import { settled } from './still';
import { readyToChargeTips, type TipCharges, tipSpecGone } from './tip-helpers';

const RUN = stamp();
/** The file of Tips' «Tip» row, as Vite serves it (dev) or as the build names it. */
const TIP_ROW = fileOf('TipStep');
/** What the sheet says when the row could not load, in the person's language. */
const ROW_LOST =
  /^(What Tips adds to the charge could not load\. Check the connection and try again\.|No se ha podido cargar lo que Propinas añade al cobro\. Comprueba la conexión e inténtalo de nuevo\.)/;

let charges: TipCharges;

test.beforeAll(async ({ browser }) => {
  charges = await readyToChargeTips(browser, { name: `E2E Lost tip ${RUN}`, sku: `E2E-LOSTTIP-${RUN}`, price: 1000 });
});

test.afterAll(async ({ browser }) => {
  await tipSpecGone(browser, { sku: charges.product.sku, before: charges.before, turnedOn: charges.turnedOn, opened: charges.opened });
});

/** Runs `steps` on the till of `a` at `size`, with the spec's product on a check of its own and the document marked. */
async function onTheTill(browser: Browser, size: { width: number; height: number }, steps: (page: Page) => Promise<void>): Promise<void> {
  const context = await browser.newContext({ baseURL: A, viewport: size, locale: 'en-US' });
  const page = await context.newPage();
  try {
    await login(page, A, '/sale/pos');
    await addToTill(page, charges.product);
    await openTillCart(page);
    await expect(linesOf(page, charges.product)).toHaveCount(1);
    await markDocument(page);
    await steps(page);
  } finally {
    await context.close();
  }
}

/** After the page loaded again: the same check on the till, and «Charge» with its «Tip» row. */
async function rowBackOnTheSameCheck(page: Page): Promise<void> {
  await expect(page).toHaveURL(new RegExp(`^${A}/sale/pos`));
  await openTillCart(page);
  await expect(linesOf(page, charges.product), 'the check is still on the till').toHaveCount(1);
  const sheet = await openCharge(page);
  await expect(sheet.locator('[data-testid=tip-step]')).toBeVisible();
  await expect(sheet.getByTestId('sale-checkout-steps-lost')).toHaveCount(0);
}

for (const size of FLEET_SIZES) {
  const label = `${size.width}x${size.height}`;

  test(`SALE-F39: after a deploy, «Charge» with the tip row's file gone loads the page again, keeps the check and shows the row, at ${label}`, async ({
    browser,
  }) => {
    await onTheTill(browser, size, async (page) => {
      const { refused } = await gone(page, TIP_ROW);
      const reloaded = page.waitForEvent('load');
      await shown(page).locator('[data-testid=pos-charge]').click();
      await reloaded;
      expect(await sameDocument(page), 'the page loads again by itself').toBe(false);
      expect(refused()).toBe(1);
      await rowBackOnTheSameCheck(page);
      await settled(page);
      await capture(page, `tip-checkout-step-lost-file-reloaded-${label}`);
    });
  });

  test(`SALE-F39: the tip row's file still gone after the page loaded again: no second reload, the sheet says so and still charges, at ${label}`, async ({
    browser,
  }) => {
    await onTheTill(browser, size, async (page) => {
      // No deploy took the file away: the server keeps answering 404 for it, also to the page loaded again.
      await gone(page, TIP_ROW, Number.POSITIVE_INFINITY);
      const reloaded = page.waitForEvent('load');
      await shown(page).locator('[data-testid=pos-charge]').click();
      await reloaded;
      expect(await sameDocument(page), 'the page loads again by itself, once').toBe(false);

      await openTillCart(page);
      await expect(linesOf(page, charges.product), 'the check is still on the till').toHaveCount(1);
      await markDocument(page);
      const sheet = await openCharge(page);
      await expect(sheet.getByTestId('sale-checkout-steps-lost')).toContainText(ROW_LOST);
      const card = charges.methods.find((method) => method.type === 'card')!;
      await sheet.locator(`[data-testid=sale-checkout-method-${card.id}]`).click();
      await expect(sheet.locator('[data-testid=sale-checkout-confirm]')).toContainText(/10[.,]00/);
      expect(await sameDocument(page), 'the page does not load again for the same file').toBe(true);
    });
  });

  test(`SALE-F39: the tip row's file gone and no answer from the server: the sheet says so with «Retry» and still charges, at ${label}`, async ({
    browser,
  }) => {
    await onTheTill(browser, size, async (page) => {
      // The row never arrives, and the server's answer for it, the check before a fresh document, is lost on the way.
      await page.route(TIP_ROW, (route) =>
        route.request().method() === 'HEAD' ? route.abort('internetdisconnected') : route.fulfill({ status: 404, body: 'Not Found' }),
      );
      const sheet = await openCharge(page);
      const lost = sheet.getByTestId('sale-checkout-steps-lost');
      await expect(lost).toContainText(ROW_LOST);
      await expect(sheet.locator('[data-testid=tip-step]')).toHaveCount(0);
      const card = charges.methods.find((method) => method.type === 'card')!;
      await sheet.locator(`[data-testid=sale-checkout-method-${card.id}]`).click();
      await expect(sheet.locator('[data-testid=sale-checkout-confirm]')).toContainText(/10[.,]00/);
      expect(await sameDocument(page)).toBe(true);
      await settled(page);
      await capture(page, `tip-checkout-step-lost-file-no-answer-${label}`);

      // «Retry», once the server answers again, loads the page again with the row.
      await page.unroute(TIP_ROW);
      const reloaded = page.waitForEvent('load');
      await lost.getByTestId('sale-checkout-steps-lost-retry').click();
      await reloaded;
      expect(await sameDocument(page), '«Retry» loads the page again').toBe(false);
      await rowBackOnTheSameCheck(page);
    });
  });
}
