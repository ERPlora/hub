// flow: REDSYS-F07 REDSYS-F08 REDSYS-F09 REDSYS-F11
import { writeFileSync } from 'node:fs';

import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { A, capture, horizontalOverflow, login, psql } from './helpers';
import { forgetPayments, insertPayment, insertRefund } from './redsys-payments';

const RUN = String(Date.now()).slice(-9);
const ORDERS = [`300${RUN}`, `400${RUN}`, `500${RUN}`];
const SIZES = [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1280, height: 900 },
];

let owner: BrowserContext;
let page: Page;
let paidId = '';
let unconfirmedId = '';
let refundPaymentId = '';
let refundId = '';
const sent: { path: string; body: Record<string, unknown> }[] = [];

async function answerAction(path: string, body: Record<string, unknown>): Promise<void> {
  await page.route(`**/api/redsys/${path}`, async (route) => {
    sent.push({ path, body: route.request().postDataJSON() });
    await route.fulfill({ json: body });
  });
}

test.beforeAll(async ({ browser }) => {
  forgetPayments(ORDERS);
  paidId = insertPayment(ORDERS[0], 'paid', true, 'e2e Table 4');
  unconfirmedId = insertPayment(ORDERS[1], 'unconfirmed', false, 'e2e Table 8');
  refundPaymentId = insertPayment(ORDERS[2], 'refund_pending', false, 'e2e Table 12');
  refundId = insertRefund(refundPaymentId);
  owner = await browser.newContext({ viewport: SIZES[2] });
  page = await owner.newPage();
  await login(page, A, '/redsys/payments');
  await answerAction('payments/print_receipt', { queued: true, job_id: 'j1', printer: 'Till' });
  await answerAction('payments/mark_paid', { id: unconfirmedId, status: 'paid' });
  await answerAction('payments/mark_not_paid', { id: unconfirmedId, status: 'not_paid' });
  await answerAction('refunds/retry', { id: refundPaymentId, status: 'refund_pending' });
  await answerAction('refunds/mark_done', { id: refundPaymentId, status: 'partly_refunded' });
});

test.afterAll(async () => {
  forgetPayments(ORDERS);
  await owner?.close();
});

test('the manager lists, opens, prints, decides and settles the online payments', async () => {
  await page.goto(`${A}/redsys/payments`);
  await expect(page.locator('[data-testid=redsys-payments]')).toBeVisible();
  for (const size of SIZES) {
    await page.setViewportSize(size);
    await expect(page.getByText('e2e Table 4', { exact: true })).toBeVisible();
    expect(await horizontalOverflow(page), `${size.width}x${size.height}`).toBe(0);
    const name = `REDSYS-PAYMENTS-${size.width}x${size.height}`;
    writeFileSync(test.info().outputPath(`${name}.png`), await capture(page, name));
  }

  await page.getByText('e2e Table 4', { exact: true }).click();
  await expect(page.locator('[data-testid=redsys-payment-detail]')).toContainText('283912');
  await page.locator('[data-testid=redsys-payment-print]').click();
  await expect.poll(() => sent.filter((call) => call.path === 'payments/print_receipt').length).toBe(1);
  expect(sent.at(-1)?.body).toEqual({ id: paidId });
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'Mark as paid: e2e Table 8' }).click();
  await expect(page.getByRole('alertdialog')).toBeVisible();
  expect(sent.filter((call) => call.path === 'payments/mark_paid')).toEqual([]);
  await page.getByRole('alertdialog').getByRole('button', { name: 'Mark as paid' }).click();
  await expect.poll(() => sent.filter((call) => call.path === 'payments/mark_paid').length).toBe(1);

  await page.getByRole('button', { name: 'Mark as not paid: e2e Table 8' }).click();
  await expect(page.getByRole('alertdialog')).toBeVisible();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Mark as not paid' }).click();
  await expect.poll(() => sent.filter((call) => call.path === 'payments/mark_not_paid').length).toBe(1);

  await page.getByText('e2e Table 12', { exact: true }).click();
  const detail = page.locator('[data-testid=redsys-payment-detail]');
  await expect(detail).toContainText('SIS0057');
  await page.locator(`[data-testid=redsys-refund-${refundId}-retry]`).click();
  await expect.poll(() => sent.filter((call) => call.path === 'refunds/retry').length).toBe(1);
  expect(sent.at(-1)?.body).toEqual({ id: refundId });
  await page.locator(`[data-testid=redsys-refund-${refundId}-mark-done]`).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Mark as returned' }).click();
  await expect.poll(() => sent.filter((call) => call.path === 'refunds/mark_done').length).toBe(1);
  expect(sent.at(-1)?.body).toEqual({ id: refundId });
  expect(psql(`select count(*) from redsys_payment where id in ('${paidId}', '${unconfirmedId}', '${refundPaymentId}')`)).toBe('3');
});

test('the payments speak Spanish on a tablet', async ({ browser }) => {
  const context = await browser.newContext({ locale: 'es-ES', viewport: SIZES[1] });
  const spanish = await context.newPage();
  try {
    await login(spanish, A, '/redsys/payments');
    await context.addCookies([{ name: 'django_language', value: 'es', domain: new URL(A).hostname, path: '/' }]);
    await spanish.reload();
    await expect(spanish.locator('[data-testid=redsys-payments]')).toContainText('Pagos online');
    await expect(spanish.locator('[data-testid=redsys-payments]')).toContainText('Por imprimir');
    writeFileSync(test.info().outputPath('REDSYS-PAYMENTS-ES-768x1024.png'), await capture(spanish, 'REDSYS-PAYMENTS-ES-768x1024'));
  } finally {
    await context.close();
  }
});
