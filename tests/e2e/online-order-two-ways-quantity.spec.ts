// A weight typed on the table's menu that reads two ways, end to end in a browser on a phone without a session, in each
// of the three sizes: the restaurant sells prawns at €32.00 the kilo, and «1,250» could be 1250 or 1.25 kg. Typed in the
// dish's sheet, the tap on «Add» that leaves the field adds nothing: the figure stays as typed with both readings under
// it, in sight. With «1.25» written, «Add» adds it. Typed in the line of the order, the tap on «Send order» sends
// nothing; with «1.5» written, the order goes at 1.5 kg. The run's table, zone and dish are removed after it.
// flow: ONLINE_ORDER-F04
import { expect, test } from '@playwright/test';

import { capture } from './captures';
import { endPhoneRun, newTableCode, type PhoneRun, runTable, startPhoneRun } from './online-order-helpers';
import { shown } from './page-on-view';
import { psql } from './psql';
import { stamp } from './sale-helpers';
import { THREE_SIZES } from './screen';
import { A } from './stack';

const RUN = stamp();
const DISH = `e2e Prawns ${RUN}`;

let started: PhoneRun;

test.beforeAll(async ({ browser }) => {
  const prawns = { name: DISH, sku: `E2E-TWO-WAYS-${RUN}`, price: 3200, unit: 'kg' };
  started = await startPhoneRun(browser, `e2e Two ways ${RUN}`, prawns);
});

test.afterAll(async () => {
  if (started) await endPhoneRun(started);
});

/** The weights the table's orders keep, as «quantity unit». */
function savedWeights(tableId: string): string {
  return psql(
    `select coalesce(string_agg(l.quantity || ' ' || l.unit, ','), '') from online_order_orderline l
       join online_order_order o on o.id = l.order_id where o.table_id = '${tableId}'`,
  );
}

for (const [place, size] of THREE_SIZES.entries()) {
  const label = `${size.width}x${size.height}`;

  test(`ONLINE_ORDER-F04: a weight that reads two ways is neither added nor sent until one is written, at ${label}`, async () => {
    const { owner, phone, run } = started;
    const tableId = await runTable(started, `94${place}`);
    await phone.setViewportSize(size);
    await phone.goto(`${A}/p/a/order/${await newTableCode(owner, tableId)}`);
    await shown(phone).locator(`[data-testid=oo-menu-dish-${run.productId}]`).click();

    const sheet = phone.locator('[data-testid=oo-menu-sheet]').last();
    const weight = sheet.locator('[data-testid=oo-dish-qty-field]');
    const add = sheet.locator('[data-testid=oo-menu-sheet-submit]');
    await weight.fill('1,250');
    await add.click();
    await expect(sheet.locator('[data-testid=oo-dish-qty-doubt]')).toBeInViewport();
    await expect(weight).toHaveValue('1,250');
    await expect(phone.locator('[data-testid=oo-order-view]')).toHaveCount(0);
    await capture(phone, `online-order-two-ways-dish-${label}`);
    await weight.fill('1.25');
    await weight.blur();
    await expect(add).toHaveText('Add · €40.00');
    await add.click();

    const bar = phone.locator('[data-testid=oo-order-view]');
    await expect(bar).toHaveText('View order (1) · €40.00');
    await bar.click();
    const order = phone.locator('[data-testid=oo-order-sheet]').last();
    const line = order.locator('[data-testid^=oo-order-qty-][data-testid$=-field]');
    const send = order.locator('[data-testid=oo-order-sheet-submit]');
    // The sheet slides up on a phone: typed in once it is whole on view.
    await expect(send).toBeInViewport({ ratio: 1 });
    await line.fill('1,250');
    await send.click();
    await expect(order.locator('[data-testid^=oo-order-qty-][data-testid$=-doubt]')).toBeInViewport();
    await expect(line).toHaveValue('1,250');
    await capture(phone, `online-order-two-ways-order-${label}`);
    expect(savedWeights(tableId)).toBe('');
    await line.fill('1.5');
    await line.blur();
    await expect(order.locator('[data-testid=oo-order-total]')).toContainText('€48.00');
    await send.click();
    await expect(shown(phone).locator('[data-testid=oo-sent-orders]')).toContainText(`1.5 kg ${DISH}`);
    expect(savedWeights(tableId)).toBe('1.500 kg');
  });
}
