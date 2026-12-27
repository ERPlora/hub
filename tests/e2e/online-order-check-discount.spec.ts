// flow: ONLINE_ORDER-F06 REDSYS-F03 REDSYS-F08
// A table's check with a discount adds up for the customer about to pay it: on the page its QR opens, each line at its
// price as at the POS, what the discount takes off and the total; the bank is sent that total, and the payment's window,
// on the owner's side, says the same lines and discount.
import { expect, test } from '@playwright/test';

import { api } from './hub-api';
import { shown } from './page-on-view';
import { endPhoneRun, publicCall, startPhoneRun } from './online-order-helpers';
import { checkToPay, forgetRedsys, sentToRedsys } from './redsys-payments';
import { capturedFitting, EVIDENCE_SIZES } from './screen';
import { A } from './stack';

test('the lines of a discounted check are at their price and, less the discount, make the total that is paid', async ({ browser }) => {
  const stamp = Date.now();
  const dish = `Burger ${stamp}`;
  const phoneRun = await startPhoneRun(browser, `Discount ${stamp}`, { name: dish, sku: `DSC${stamp}`, price: 1350 });
  const { owner, page } = phoneRun;
  const customer = await browser.newContext({ locale: 'es-ES', viewport: EVIDENCE_SIZES[0] });
  const phone = await customer.newPage();
  let checkId = '';
  try {
    const made = await checkToPay(phoneRun, `D${stamp % 1000}`, '1');
    checkId = made.checkId;
    const water = { order_id: checkId, name: 'Agua', unit_price: 200, tax_category_key: 'restaurant.drink' };
    expect((await api(owner, A, 'POST', '/sale/orders/add_open_line', water)).status).toBe(200);
    const off = { order_id: checkId, discount_percent: '10' };
    expect((await api(owner, A, 'POST', '/sale/orders/set_discount', off)).status).toBe(200);

    await phone.goto(`${A}/p/a/order/${made.code}`);
    const view = shown(phone).locator('[data-testid=oo-check-view]');
    await expect(view).toHaveText('Ver la cuenta · 13,95 €');
    await view.click();
    const lines = phone.locator('[data-testid=oo-check-lines] [data-testid^=oo-check-line-]');
    await expect(lines).toHaveCount(2);
    await expect(lines.filter({ hasText: dish })).toContainText('13,50 €');
    await expect(lines.filter({ hasText: 'Agua' })).toContainText('2,00 €');
    const discount = phone.locator('[data-testid=oo-check-discount]');
    for (const size of EVIDENCE_SIZES) {
      await phone.setViewportSize(size);
      await expect(discount).toContainText('−1,55 €');
      await expect(phone.locator('[data-testid=oo-check-total]')).toContainText('13,95 €');
      await capturedFitting(phone, `your-check-discount-${size.label}`, size.label);
    }

    const check = await publicCall<{ version: number }>(phone, 'online_order.public.check', { code: made.code });
    const pay = { code: made.code, order_id: checkId, version: check.body.version };
    const started = await publicCall<{ id: string; fields: Record<string, string> }>(phone, 'online_order.public.pay', pay);
    expect(started.status, JSON.stringify(started.body)).toBe(200);
    expect(sentToRedsys(started.body.fields)).toMatchObject({ Ds_Merchant_Amount: 1395 });

    await page.goto(`${A}/redsys/payments?open=${started.body.id}&modal=record`);
    const paid = page.locator('[data-testid=redsys-payment-lines]');
    for (const size of EVIDENCE_SIZES) {
      await page.setViewportSize(size);
      await expect(paid).toContainText('€13.50');
      await expect(page.locator('[data-testid=redsys-payment-discount]')).toContainText('−€1.55');
      await expect(page.locator('[data-testid=redsys-payment-amount]')).toContainText('€13.95');
      await page.locator('[data-testid=redsys-payment-discount]').scrollIntoViewIfNeeded();
      await capturedFitting(page, `payment-detail-discount-${size.label}`, size.label);
    }
  } finally {
    forgetRedsys(checkId);
    await customer.close();
    await endPhoneRun(phoneRun);
  }
});
