// flow: REDSYS-F07 REDSYS-F11
// The notification centre of a business that takes card payments from its tables with Redsys, as its owner meets it in
// Spanish at 375, 820 and 1440: a receipt of an online payment left to print and a refund Redsys has not made each come
// as a notice in the server's words, with nothing past the right edge. They lead to the online payments, a screen that
// does not exist yet: until it does, the notice has no button, as the action centre gives none to a route that falls on
// the 404. The run's payments are written straight in hub `a`'s database, as a charge without a receipt printer and a
// refused refund leave them, before the Home is opened (nothing announces them), and removed after it.
import { writeFileSync } from 'node:fs';

import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { closeActionCenter, featureNotice, noticeButton, serverCounter } from './action-center';
import { A, capture, horizontalOverflow, login, psql, untilStill } from './helpers';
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

function payment(orderNumber: string, status: string, receiptPending: boolean): string {
  return `insert into redsys_payment (id, order_id, title, lines, amount, order_number, environment, merchant_code,
    terminal, status, response_code, authorization_code, receipt_pending, decided_by, created_at)
    values (gen_random_uuid(), gen_random_uuid(), 'e2e Mesa ${orderNumber}', '[]', 2550, '${orderNumber}', 'test',
    '999008881', '001', '${status}', '0000', '283912', ${receiptPending}, '', now())`;
}

function forgetTheRun(): void {
  const ours = `select id from redsys_payment where order_number in ('${PRINT_ORDER}', '${REFUND_ORDER}')`;
  psql(`delete from redsys_refund where payment_id in (${ours}); delete from redsys_payment where id in (${ours})`);
}

test.beforeAll(async ({ browser }) => {
  forgetTheRun();
  psql(payment(PRINT_ORDER, 'paid', true));
  psql(payment(REFUND_ORDER, 'refund_pending', false));
  psql(`insert into redsys_refund (id, payment_id, amount, reason, status, response_code, created_at, resolved_by)
    select gen_random_uuid(), id, 2550, 'rejected', 'failed', 'SIS0057', now(), '' from redsys_payment
    where order_number = '${REFUND_ORDER}'`);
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
      await expect(noticeButton(featured, counter!.action_label)).toHaveCount(0);
      expect(await horizontalOverflow(page), `${notice.key} ${size.width}x${size.height}`).toBe(0);
      const name = `REDSYS-BELL-${notice.key.split('.')[1]}-${size.width}x${size.height}`;
      writeFileSync(test.info().outputPath(`${name}.png`), await capture(page, name));
      await closeActionCenter(page);
    }
  }
});
