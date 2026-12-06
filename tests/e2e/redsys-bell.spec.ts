// flow: REDSYS-F07 REDSYS-F11
// The notification centre of a business that takes card payments from its tables with Redsys, as its owner meets it in
// Spanish at 375, 820 and 1440: a receipt of an online payment left to print and a refund Redsys has not made each come
// as a notice in the server's words, with nothing past the right edge, and its button opens the online payments.
// The run's payments are written straight in hub `a`'s database, as a charge without a receipt printer and a
// refused refund leave them, before the Home is opened (nothing announces them), and removed after it.
import { writeFileSync } from 'node:fs';

import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { closeActionCenter, featureNotice, noticeButton, serverCounter } from './action-center';
import { capture } from './captures';
import { login } from './login';
import { horizontalOverflow, shown } from './page-on-view';
import { A } from './stack';
import { untilStill } from './still';
import { forgetPayments, insertPayment, insertRefund } from './redsys-payments';
import { spanishContext } from './home-helpers';
import { withRetry } from './retry';
import { THREE_SIZES } from './screen';

/** The run's two order numbers in Redsys's portal: twelve digits, unique to the run. */
const RUN = String(Date.now()).slice(-9);
const PRINT_ORDER = `100${RUN}`;
const REFUND_ORDER = `200${RUN}`;

const NOTICES = [
  { key: 'redsys.receipts_to_print', title: /^\d+ (tique de un pago online|tiques de pagos online) por imprimir$/ },
  { key: 'redsys.refunds_to_settle', title: /^\d+ (devolución de un pago online|devoluciones de pagos online) por resolver$/ },
];

let owner: BrowserContext;
let page: Page;

function forgetTheRun(): void {
  forgetPayments([PRINT_ORDER, REFUND_ORDER]);
}

test.beforeAll(async ({ browser }) => {
  forgetTheRun();
  insertPayment(PRINT_ORDER, 'paid', true);
  const refundPayment = insertPayment(REFUND_ORDER, 'refund_pending', false);
  insertRefund(refundPayment, 2550, 'SIS0057');
  owner = await spanishContext(browser, THREE_SIZES[2]);
  page = await owner.newPage();
  await login(page, A, '/');
  // The Home again in Spanish. The business takes one request at a time: while the Home still reads, opening it again
  // is answered 503 «Too many requests», which ran nothing, so it is opened again a second later, as `api` does.
  await untilStill(page);
  await owner.addCookies([{ name: 'django_language', value: 'es', domain: new URL(A).hostname, path: '/' }]);
  await withRetry(
    async () => {
      if ((await page.goto(`${A}/`))?.status() === 503) throw new Error('the hub is busy');
    },
    { attempts: 6, isRetryable: (error) => (error as Error).message === 'the hub is busy' },
  );
  await expect(page.locator('html')).toHaveAttribute('lang', /^es/);
});

test.afterAll(async () => {
  forgetTheRun();
  await owner?.close();
});

test('REDSYS-F07, REDSYS-F11: the receipts to print and the refunds to settle are notices in the server\'s words', async () => {
  for (const notice of NOTICES) {
    const counter = await serverCounter(owner, notice.key);
    expect(counter?.title).toMatch(notice.title);
    for (const size of THREE_SIZES) {
      await page.setViewportSize(size);
      const featured = await featureNotice(page, counter!.title);
      await expect(featured.locator('h3')).toHaveText(counter!.title);
      await expect(featured.locator('.action-featured__body')).toHaveText(counter!.body!);
      await expect(noticeButton(featured, counter!.action_label)).toBeVisible();
      expect(await horizontalOverflow(page), `${notice.key} ${size.width}x${size.height}`).toBe(0);
      const name = `REDSYS-BELL-${notice.key.split('.')[1]}-${size.width}x${size.height}`;
      writeFileSync(test.info().outputPath(`${name}.png`), await capture(page, name));
      await closeActionCenter(page);
    }
    await noticeButton(await featureNotice(page, counter!.title), counter!.action_label).click();
    await expect(page).toHaveURL(`${A}/redsys/payments`);
    await expect(shown(page).locator('[data-testid=redsys-payments-row]').first()).toBeVisible();
    await page.goBack();
    await untilStill(page);
  }
});
