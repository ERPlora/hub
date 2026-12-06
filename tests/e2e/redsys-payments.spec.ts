// flow: REDSYS-F07 REDSYS-F08 REDSYS-F09 REDSYS-F11
// Redsys › Online payments as the owner of `a` uses it. A table's phone starts paying its check by card and Redsys's
// confirmation never comes, so the payment shows unconfirmed. The owner finds it by its order number, opens it, marks it
// as paid once the dialog asks (the check is charged in Sales), prints its receipt on the device (no receipt printer
// takes it here), and retries and then marks as returned a refund Redsys did not answer. Each action's own call answers
// 200. Neither Redsys nor the AEAT is reached: the refund is asked again with no key saved, so nothing leaves.
import { type BrowserContext, expect, type Locator, type Page, type Request, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import { saveSessionForTheSweep, signedInSpanish } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import { arrivalCard, serverCounter } from './action-center';
import { browserPrints, stubBrowserPrint } from './browser-print';
import { confirmDialog } from './flow-helpers';
import { cleanInvoices, ensureIssuer, snapshotSeries } from './invoice-helpers';
import { endPhoneRun, publicCall, startPhoneRun } from './online-order-helpers';
import { relayPass } from './outbox-relay';
import { checkToPay, forgetRedsys, insertRefund } from './redsys-payments';
import { capturedFitting, THREE_SIZES } from './screen';
import { rowAction } from './service-helpers';

const TABLE = 'redsys-payments';
/** The phone, the tablet and the desk the screen is seen at. */
const SIZES = [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1280, height: 800 },
] as const;

/** `what` seen at each size, with nothing past the right edge, and a capture named `name` of each. */
async function seenAtEachSize(page: Page, name: string, what: Locator): Promise<void> {
  for (const size of SIZES) {
    const label = `${size.width}x${size.height}`;
    await page.setViewportSize(size);
    await expect(what).toBeVisible();
    await capturedFitting(page, `${name}-${label}`, label);
  }
  await page.setViewportSize(THREE_SIZES[2]);
}

/** The POSTs `page` sends to `/api/redsys/<path>`, counted from now on. */
function postsTo(page: Page, path: string): Request[] {
  const sent: Request[] = [];
  page.on('request', (request) => {
    if (request.method() === 'POST' && new URL(request.url()).pathname === `/api/redsys/${path}`) sent.push(request);
  });
  return sent;
}

/** The answer of the next POST `page` sends to `/api/redsys/<path>`. */
const answerOf = (page: Page, path: string) =>
  page.waitForResponse((response) => new URL(response.url()).pathname === `/api/redsys/${path}` && response.request().method() === 'POST');

/** The list searched by the payment's `order` number: its one row, named by its check's `title` (a narrow screen
 *  leaves the order's column out). */
async function rowOf(page: Page, order: string, title: string) {
  await shown(page).locator(`[data-testid=${TABLE}-search] input`).fill(order);
  const rows = shown(page).locator(`[data-testid=${TABLE}-row]`);
  await expect(rows).toHaveCount(1);
  await expect(rows.filter({ hasText: title })).toHaveCount(1);
  // The one row the search leaves: on a phone its check, which names it, waits under it.
  return rows.first();
}

/** A table of the run whose phone started paying `quantity` of the run's dish: the payment's id, title and order. */
async function unconfirmedPayment(phoneRun: Awaited<ReturnType<typeof startPhoneRun>>, number: string) {
  const made = await checkToPay(phoneRun, number, '2');
  await phoneRun.phone.goto(`${A}/p/a/order/${made.code}`);
  const check = await publicCall<{ version: number }>(phoneRun.phone, 'online_order.public.check', { code: made.code });
  const pay = { code: made.code, order_id: made.checkId, version: check.body.version };
  const started = await publicCall<{ id: string }>(phoneRun.phone, 'online_order.public.pay', pay);
  expect(started.status, JSON.stringify(started.body)).toBe(200);
  const read = await api<{ title: string; order_number: string }>(phoneRun.owner, A, 'GET', `/redsys/payments/detail?id=${started.body.id}`);
  return { id: started.body.id, checkId: made.checkId, ...read.data };
}

test('REDSYS-F08, F09, F07, F11: the owner reads, decides, prints and settles the online payments', async ({ browser }) => {
  const stamp = Date.now();
  snapshotSeries();
  const dish = { name: `Online dish ${stamp}`, sku: `E2E-INV-RPAY${stamp}`, price: 750 };
  const phoneRun = await startPhoneRun(browser, `Payments ${stamp}`, dish);
  const { owner, page } = phoneRun;
  let checkId = '';
  let spanish: BrowserContext | undefined;
  try {
    await ensureIssuer(owner);
    await saveSessionForTheSweep(owner);
    const payment = await unconfirmedPayment(phoneRun, `R${stamp % 1000}`);
    checkId = payment.checkId;

    // REDSYS-F08: the list and the payment's window.
    await page.goto(`${A}/redsys/payments`);
    const row = await rowOf(page, payment.order_number, payment.title);
    await expect(row).toContainText('Unconfirmed');
    await expect(row).toContainText('€15.00');
    await seenAtEachSize(page, 'REDSYS-F08-payments', row);
    await row.getByText(payment.title, { exact: true }).click();
    // The payment's window opens over the page, outside it.
    const inWindow = (testid: string) => page.locator(`[data-testid=${testid}]`);
    await expect(inWindow('redsys-payment-lines')).toContainText(`2× ${dish.name}`);
    await expect(inWindow('redsys-payment-order')).toContainText(payment.order_number);
    await seenAtEachSize(page, 'REDSYS-F08-payment-detail', inWindow('redsys-payment-facts'));
    await inWindow('redsys-payment-close').click();

    // REDSYS-F09: marked as paid only once the dialog is answered; the check is charged in Sales.
    const decided = postsTo(page, 'payments/mark_paid');
    const paid = answerOf(page, 'payments/mark_paid');
    await rowAction(page, TABLE, payment.id, 'mark-paid');
    await confirmDialog(page, `Mark ${payment.title} as paid?`, async () => expect(decided).toHaveLength(0));
    const answer = await paid;
    expect([answer.status(), await answer.json()]).toEqual([200, { id: payment.id, status: 'paid' }]);
    const charged = await api<{ status: string }>(owner, A, 'GET', `/sale/orders/detail?order_id=${checkId}`);
    expect(charged.data.status).toBe('completed');
    await expect(row).toContainText('Paid');
    await expect(row).toContainText('To print');
    // The receipt left to print comes as a notice whose card lies over the row's buttons and stays while the pointer
    // is on it: it is let come and go before the row is pressed.
    const toPrint = await serverCounter(owner, 'redsys.receipts_to_print');
    await expect(arrivalCard(page)).toContainText(toPrint!.title);
    await expect(arrivalCard(page)).toHaveCount(0, { timeout: 15_000 });

    // REDSYS-F07: no receipt printer takes it, so the device prints it and only then is it noted as printed.
    await stubBrowserPrint(page);
    const printed = postsTo(page, 'payments/print_receipt');
    const onDevice = page.waitForResponse(
      (response) => response.url().endsWith('/api/redsys/payments/print_receipt') && response.request().postDataJSON()?.on_device === true,
    );
    await rowAction(page, TABLE, payment.id, 'print');
    expect((await onDevice).status()).toBe(200);
    expect(printed.map((request) => request.postDataJSON())).toEqual([{ id: payment.id }, { id: payment.id, on_device: true }]);
    expect(await browserPrints(page)).toBe(1);
    await expect(row).toContainText('Printed');
    expect(psql(`select receipt_pending from redsys_payment where id = '${payment.id}'`)).toBe('f');

    // REDSYS-F11: a refund Redsys did not answer, asked again after a warning and then marked as returned.
    psql(`update redsys_settings set key_token = ''`);
    const refund = insertRefund(payment.id, 500, '', 'refunded');
    psql(`update redsys_payment set status = 'refund_pending' where id = '${payment.id}'`);
    await page.reload();
    const pending = await rowOf(page, payment.order_number, payment.title);
    await expect(pending).toContainText('Refund pending');
    const retried = postsTo(page, 'refunds/retry');
    const asked = answerOf(page, 'refunds/retry');
    await rowAction(page, TABLE, payment.id, 'retry');
    await confirmDialog(page, 'Retry this refund?', async () => expect(retried).toHaveLength(0));
    const retry = await asked;
    expect([retry.status(), await retry.json()]).toEqual([200, { id: payment.id, status: 'refund_pending' }]);
    expect(retried.map((request) => request.postDataJSON())).toEqual([{ id: refund }]);
    await expect.poll(() => psql(`select status, sent_at is not null from redsys_refund where id = '${refund}'`)).toBe('failed|t');

    await pending.getByText(payment.title, { exact: true }).click();
    await expect(inWindow(`redsys-refund-${refund}`)).toContainText('Redsys did not answer');
    const returned = answerOf(page, 'refunds/mark_done');
    await inWindow(`redsys-refund-${refund}-mark-done`).click();
    await confirmDialog(page, 'Mark this refund as returned?');
    const done = await returned;
    expect([done.status(), await done.json()]).toEqual([200, { id: payment.id, status: 'partly_refunded' }]);
    await expect(inWindow('redsys-payment-status')).toContainText('Partly refunded');
    await inWindow('redsys-payment-close').click();
    // What was given back reads under the amount, not beside it.
    const given = pending.getByText('Refunded €5.00', { exact: true });
    await expect(given).toBeVisible();
    const amountBox = await pending.getByText('€15.00', { exact: true }).boundingBox();
    expect((await given.boundingBox())!.y).toBeGreaterThanOrEqual(amountBox!.y + amountBox!.height);

    // The same list in Spanish, on a tablet.
    const signed = await signedInSpanish(browser, THREE_SIZES[1], '/redsys/payments');
    spanish = signed.context;
    const spoken = await rowOf(signed.page, payment.order_number, payment.title);
    await expect(spoken).toContainText('Devuelto en parte');
    await expect(spoken).toContainText('Impreso');
    await capture(signed.page, 'REDSYS-F08-payments-es-820x1180');
  } finally {
    await spanish?.close();
    relayPass();
    forgetRedsys(checkId);
    cleanInvoices();
    await endPhoneRun(phoneRun);
  }
});
