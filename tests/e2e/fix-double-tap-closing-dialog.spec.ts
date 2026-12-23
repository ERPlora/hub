// flow: ONLINE_ORDER-F04
// A tablet often repeats a tap, about 0.15 s after the first. On the table's page a customer opens without a session,
// «Add» of a dish's sheet puts the dish in the order and closes the sheet, sending nothing: the second tap of a double
// tap reached the same «Add» while the sheet slid away and put the dish in twice. A dialog on its way out takes no tap.
// Double tapped as the QA's tablet held sideways does it, which attends the second touch before the sheet has moved:
// here the page's animations run at a hundredth of their speed meanwhile. The order has one line of one dish.
import { type BrowserContext, expect, test } from '@playwright/test';

import { touchTwice } from './click-landing';
import { createProduct } from './inventory-helpers';
import { TABLET } from './login';
import { forgetTheRun, letOnlineOrdersGo, newTable, newTableCode, ownerWithOnlineOrders } from './online-order-helpers';
import { shown } from './page-on-view';
import { stamp } from './sale-helpers';
import { A } from './stack';
import { playbackRate, settled } from './still';

const RUN = stamp();

let owner: BrowserContext;
let visitor: BrowserContext;
const turnedOn: string[] = [];
const made = { tables: [] as string[], productId: '', zoneId: '' };

test.beforeAll(async ({ browser }) => {
  ({ owner, zoneId: made.zoneId } = await ownerWithOnlineOrders(browser, `e2e Double tap ${RUN}`, turnedOn));
  made.tables.push(await newTable(owner, made.zoneId, '917'));
  made.productId = (await createProduct(owner, { name: `e2e Croquettes ${RUN}`, sku: `E2E-TAP-${RUN}`, price: 600 })).id;
  // The QA's tablet held sideways, without a session of the business.
  visitor = await browser.newContext({ viewport: TABLET, hasTouch: true, locale: 'en-US' });
});

test.afterAll(async () => {
  try {
    await forgetTheRun(owner, made);
  } finally {
    await letOnlineOrdersGo(owner, turnedOn, visitor);
  }
});

test('ONLINE_ORDER-F04: a double tap on «Add» of a dish’s sheet puts the dish in the order once', async () => {
  const code = await newTableCode(owner, made.tables[0]);
  const phone = await visitor.newPage();
  await phone.goto(`${A}/p/a/order/${code}`);
  await shown(phone).locator(`[data-testid=oo-menu-dish-${made.productId}]`).click();
  const sheet = phone.locator('ion-modal[data-testid=oo-menu-sheet]').last();
  const add = sheet.locator('[data-testid=oo-menu-sheet-submit]');
  await expect(add).toBeEnabled();
  // The sheet is in the page a moment before it starts to slide in, and nothing moves meanwhile. Changing the speed of the
  // animations just as one starts leaves it waiting, and the sheet would never come in.
  await expect(add).toBeInViewport();
  await settled(phone);
  const devtools = await visitor.newCDPSession(phone);
  await devtools.send('Animation.enable');

  await playbackRate(devtools, 0.01);
  await touchTwice(phone, add);
  await playbackRate(devtools, 1);

  await expect(sheet).toBeHidden();
  await settled(phone);
  const view = phone.locator('[data-testid=oo-order-view]');
  await expect(view).toContainText('(1)');
  await view.click();
  const order = phone.locator('[data-testid=oo-order-sheet]').last();
  await expect(order.locator('[data-testid^=oo-order-line-]')).toHaveCount(1);
});
