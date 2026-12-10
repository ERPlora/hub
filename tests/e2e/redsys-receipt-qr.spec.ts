// flow: REDSYS-F07 VERIFACTU-F19 INVOICE-F04
// The receipt of an online payment that the device prints is the sale's own document. The owner writes a receipt footer
// in Sales' settings; a table's phone starts paying its check; the owner marks it as paid, so the check is charged in
// Sales and Invoicing issues its ticket, whose record VeriFactu seals for the AEAT's testing environment (nothing is
// sent). The employee, who sees the online payments but not that sale nor its invoice nor Sales' settings, prints its
// receipt from Online payments with no receipt printer: the paper the device prints carries «Tax QR:», the record's QR
// and «VERI*FACTU», the QR to ask for the full invoice with the ticket's code under it, and the footer, seen as it
// prints at three sizes. Neither Redsys nor the AEAT is reached.
import { expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { signedIn } from './flow-helpers';
import { api } from './hub-api';
import { cleanInvoices, ensureIssuer, snapshotSeries } from './invoice-helpers';
import { endPhoneRun, startPhoneRun } from './online-order-helpers';
import { relayPass } from './outbox-relay';
import { shown } from './page-on-view';
import { forgetRedsys, printedOnDevice, unconfirmedPayment } from './redsys-payments';
import { EMPLOYEE } from './saas-sign-in';
import { THREE_SIZES } from './screen';
import { A } from './stack';

const TABLE = 'redsys-payments';

interface FiscalRecord {
  qr_url: string;
  qr_svg: string;
  environment: string;
}

/** The paper the device was handed, as the browser prints it (the print dialog is stood in for and never closes). */
const printedPaper = (page: Page) => page.locator('body > .ep-print-root [data-testid=sale-receipt]');

test('REDSYS-F07: the employee prints an online payment’s receipt on the device as the sale’s document, with its QRs and footer', async ({ browser }) => {
  const stamp = Date.now();
  snapshotSeries();
  const dish = { name: `QR dish ${stamp}`, sku: `E2E-INV-RQR${stamp}`, price: 750 };
  const phoneRun = await startPhoneRun(browser, `Receipt QR ${stamp}`, dish);
  const { owner } = phoneRun;
  const footer = `Thank you, see you soon ${stamp}`;
  const footerWas = (await api<{ receipt_footer: string }>(owner, A, 'GET', '/sale/settings')).data.receipt_footer;
  let checkId = '';
  let employee: Awaited<ReturnType<typeof signedIn>> | undefined;
  try {
    await ensureIssuer(owner);
    expect((await api(owner, A, 'POST', '/sale/settings', { receipt_footer: footer })).status).toBe(200);
    const payment = await unconfirmedPayment(phoneRun, `Q${stamp % 1000}`);
    checkId = payment.checkId;
    expect((await api(owner, A, 'POST', '/redsys/payments/mark_paid', { id: payment.id })).status).toBe(200);
    const detail = await api<{ sale: { id: string } }>(owner, A, 'GET', `/redsys/payments/detail?id=${payment.id}`);
    const sale = await api<{ invoice_id: string; receipt_code: string | null }>(
      owner,
      A,
      'GET',
      `/sale/sales/detail?sale_id=${detail.data.sale.id}`,
    );
    expect(sale.data.receipt_code, 'the ticket carries its code to ask for the full invoice').toBeTruthy();
    const found = await api<{ record: FiscalRecord | null }>(owner, A, 'GET', `/verifactu/records/by_invoice?invoice_id=${sale.data.invoice_id}`);
    const record = found.data.record;
    expect(record, 'VeriFactu sealed the ticket of the charge').not.toBeNull();
    // The AEAT's testing environment only: nothing here may point at the real one.
    expect([record?.environment, record?.qr_url.startsWith('https://prewww2.aeat.es/')]).toEqual(['testing', true]);

    employee = await signedIn(browser, '/redsys/payments', THREE_SIZES[2], EMPLOYEE);
    const { page } = employee;
    await shown(page).locator(`[data-testid=${TABLE}-search] input`).fill(payment.order_number);
    await expect(shown(page).locator(`[data-testid=${TABLE}-row]`)).toHaveCount(1);
    await printedOnDevice(page, TABLE, payment.id);

    const qr = printedPaper(page).locator('[data-testid=sale-receipt-qr]');
    await expect(qr).toContainText('Tax QR:');
    await expect(qr).toContainText('VERI*FACTU');
    await expect(qr.locator('img')).toHaveAttribute('src', record?.qr_svg ?? '');
    const claim = printedPaper(page).locator('[data-testid=sale-receipt-claim]');
    await expect(claim).toContainText('Scan to ask for your full invoice');
    await expect(claim.locator('img')).toHaveAttribute('src', /^data:image\/png;base64,/);
    await expect(claim.locator('[data-testid=sale-receipt-claim-hint]')).toHaveText(sale.data.receipt_code ?? '');
    await expect(printedPaper(page).locator('[data-testid=sale-receipt-footer]')).toHaveText(footer);

    // The paper as the browser prints it, at each size.
    await page.emulateMedia({ media: 'print' });
    for (const size of THREE_SIZES) {
      await page.setViewportSize(size);
      await expect(printedPaper(page).locator('[data-testid=sale-receipt-qr] img')).toBeVisible();
      await expect(printedPaper(page).locator('[data-testid=sale-receipt-claim] img')).toBeVisible();
      await expect(printedPaper(page).locator('[data-testid=sale-receipt-footer]')).toBeVisible();
      await capture(page, `REDSYS-F07-device-receipt-qr-${size.width}x${size.height}`);
    }
  } finally {
    await api(owner, A, 'POST', '/sale/settings', { receipt_footer: footerWas });
    await employee?.context.close();
    relayPass();
    forgetRedsys(checkId);
    cleanInvoices();
    await endPhoneRun(phoneRun);
  }
});
