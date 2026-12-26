// «Charge» open on a check in a customer's name while another device puts the check in somebody else's (hub#4798): the
// press charges nobody, says «The check changed while it was being charged…» and shows the new customer's details; the
// next one charges her, with the payments already taken still there. The other device is the API here. And the everyday
// case: the customer chosen on this till right before «Charge» is charged on the first press.
// flow: SALE-F01, SALE-F04, CUSTOMER-F19
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { afterADoubleTap } from './click-landing';
import { type Card, createCard, e2eName, inputOf, pickCustomer, spanishMobile } from './customer-helpers';
import { cleanFloorRun, type RunTable, setUpFloorRun } from './floor-run-helpers';
import { api } from './hub-api';
import { atEachSize } from './online-order-helpers';
import { shown } from './page-on-view';
import { psql } from './psql';
import { openCharge } from './sale-charge-helpers';
import { stamp, tillReady } from './sale-helpers';
import { ownerPage, post } from './service-helpers';
import { A } from './stack';

const RUN = stamp();
const TAG = 'E2E CWC';
const CHANGED = /The check changed while it was being charged|La cuenta ha cambiado mientras se cobraba/;
const invoiced: RunTable = { id: '', number: `${RUN}I`, check: '' };
const own: RunTable = { id: '', number: `${RUN}O`, check: '' };

test.use({ locale: 'en-US' });

test.beforeAll(async ({ browser }) => {
  cleanFloorRun(TAG);
  const { context } = await ownerPage(browser, '/table/floor-plan');
  await setUpFloorRun(context, { tag: TAG, stamp: RUN, tables: [invoiced, own] });
  await context.close();
});

test.afterAll(() => cleanFloorRun(TAG));

const company = (context: BrowserContext, label: string, taxId: string, address: string): Promise<Card> =>
  createCard(context, { name: e2eName(label), phone: spanishMobile(), tax_id: taxId, address, postal_code: '28001', city: 'Madrid', country: 'ES' });

async function cardMethod(context: BrowserContext): Promise<string> {
  const methods = await api<{ rows: { id: string; type: string }[] }>(context, A, 'GET', '/sale/payment_methods');
  return methods.data.rows.find((row) => row.type === 'card')!.id;
}

async function onTheTill(page: Page, check: string): Promise<void> {
  await page.goto(`${A}/sale/pos?order=${check}`);
  await tillReady(page);
}

const press = (sheet: Locator) => sheet.locator('[data-testid=sale-checkout-confirm]').click();
const saleOf = (check: string) => psql(`select customer_id || '|' || customer_name || '|' || customer_tax_id || '|' || document_type from sale_sale where order_id = '${check}'`);

test('SALE-F01, SALE-F04: the customer changed on another device with «Charge» open is charged only once the sheet shows her', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/sale/pos', { width: 1440, height: 900 });
  try {
    const before = await company(context, 'Before', 'B12345674', 'Calle Mayor 1');
    const after = await company(context, 'After', '12345678Z', 'Calle Luna 3');
    const card = await cardMethod(context);
    await post(context, '/customer/orders/link', { order_id: invoiced.check, customer_id: before.id }, 200);
    await onTheTill(page, invoiced.check);
    await expect(shown(page).locator('[data-testid=pos-customer-chip]')).toContainText(before.name);

    const sheet = await openCharge(page);
    await sheet.locator('[data-testid=sale-checkout-doc-invoice]').click();
    await expect(inputOf(sheet, 'sale-checkout-recipient-name')).toHaveValue(before.name);
    await sheet.locator('[data-testid=sale-checkout-split]').click();
    await sheet.locator(`[data-testid=sale-checkout-method-${card}]`).click();
    await sheet.locator('[data-testid=sale-checkout-keypad-2]').click();
    await sheet.locator('[data-testid=sale-checkout-add-leg]').click();
    await afterADoubleTap(page);
    await sheet.locator('[data-testid=sale-checkout-add-leg]').click();
    await expect(sheet.locator('[data-testid=sale-checkout-leg]')).toHaveCount(2);

    await post(context, '/customer/orders/link', { order_id: invoiced.check, customer_id: after.id }, 200);
    await press(sheet);
    const refusal = sheet.locator('[data-testid=sale-checkout-error]');
    await expect(refusal).toContainText(CHANGED);
    await expect(inputOf(sheet, 'sale-checkout-recipient-name')).toHaveValue(after.name);
    expect(psql(`select count(*) from sale_sale where order_id = '${invoiced.check}'`)).toBe('0');
    await atEachSize(page, 'sale-customer-changed', async () => {
      await expect(refusal).toBeVisible();
      await expect(sheet.locator('[data-testid=sale-checkout-leg]')).toHaveCount(2);
    });

    await press(sheet);
    await expect(page.locator('[data-testid=sale-document-modal] [data-testid=sale-receipt]')).toBeVisible();
    expect(saleOf(invoiced.check)).toBe(`${after.id}|${after.name}|12345678Z|invoice`);
    expect(psql(`select count(*) from sale_salepayment p join sale_sale s on s.id = p.sale_id where s.order_id = '${invoiced.check}'`)).toBe('2');
  } finally {
    await context.close();
  }
});

test('SALE-F01: the customer chosen on this till right before «Charge» is charged on the first press', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/sale/pos', { width: 1440, height: 900 });
  try {
    const card = await cardMethod(context);
    const ana = await createCard(context, { name: e2eName('Own'), phone: spanishMobile() });
    await onTheTill(page, own.check);
    await pickCustomer(page, shown(page), ana);
    const sheet = await openCharge(page);
    await sheet.locator(`[data-testid=sale-checkout-method-${card}]`).click();
    await press(sheet);
    await expect(page.locator('[data-testid=sale-document-modal] [data-testid=sale-receipt]')).toBeVisible();
    expect(saleOf(own.check)).toBe(`${ana.id}|${ana.name}||ticket`);
  } finally {
    await context.close();
  }
});
