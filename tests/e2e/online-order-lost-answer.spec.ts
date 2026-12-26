// «Send order» on a customer's phone without a session, its answer lost on its way after the server saved the order
// (a phone whose coverage comes and goes). The order's sheet says it could not confirm it, at each of the three sizes,
// and «Send order» again shows the order already sent: the table has one order, and at a table with an open check its
// dish is in the check once; for pickup, one order. The run's tables, dish, zone, orders and card are removed after it.
// flow: ONLINE_ORDER-F04, ONLINE_ORDER-F05, ONLINE_ORDER-F09
import { expect, type Locator, type Page, test } from '@playwright/test';

import { afterADoubleTap } from './click-landing';
import { api } from './hub-api';
import { loseTheAnswer } from './lost-answer';
import {
  addDishAndOpenTheOrder,
  endPhoneRun,
  forgetThePickups,
  newTableCode,
  openTodayForPickup,
  type PhoneRun,
  runTable,
  sendPickup,
  sentAs,
  startPhoneRun,
} from './online-order-helpers';
import { psql } from './psql';
import { stamp } from './sale-helpers';
import { capturedFitting, THREE_SIZES } from './screen';
import { A } from './stack';

const RUN = stamp();
const NAME = `e2e Lost ${RUN}`;
const UNCONFIRMED = 'We couldn’t confirm whether your order was sent. Sending it again won’t send it twice.';
const SEND = '/online_order.public.send';

let started: PhoneRun;
let openToday = '';
let later = '';

test.beforeAll(async ({ browser }) => {
  started = await startPhoneRun(browser, `e2e Lost zone ${RUN}`, { name: `e2e Water ${RUN}`, sku: `E2E-LOST-${RUN}`, price: 200 });
  ({ openToday, later } = await openTodayForPickup(started.owner, `e2e Lost open ${RUN}`));
});

test.afterAll(async () => {
  if (!started) return;
  try {
    await forgetThePickups(started.owner, NAME, openToday);
  } finally {
    await endPhoneRun(started);
  }
});

const pressSend = (phone: Page) => phone.locator('[data-testid=oo-order-sheet-submit]').last().click();
const count = (sql: string) => Number(psql(`select count(*) from (${sql}) found`));
/** A table of the run, numbered apart in each repetition of the test. */
const tableOfTheRun = (number: string) => runTable(started, `${number}${test.info().repeatEachIndex}`);

/** A phone of its own for each test: the orders a tab sent show under «Your orders» from its session. */
let phone: Page;
test.beforeEach(async () => {
  phone = await started.visitor.newPage();
});
test.afterEach(async () => {
  await phone.close();
});

/** «Send order» pressed with its answer lost: the sheet says it could not confirm the order, and the customer presses
 *  again later than a double tap. */
async function sentWithTheAnswerLost(phone: Page, sheet: Locator, send: () => Promise<void>): Promise<void> {
  const said = await loseTheAnswer(phone, SEND);
  await send();
  await expect(sheet.locator('[data-testid=oo-order-sheet-error]')).toContainText(UNCONFIRMED);
  expect(said().status).toBe(200);
  await afterADoubleTap(phone);
}

test('ONLINE_ORDER-F04: «Send order» again after a lost answer leaves the table one order, at each size', async () => {
  const { owner } = started;
  const tableId = await tableOfTheRun('961');
  await phone.setViewportSize(THREE_SIZES[0]);
  await phone.goto(`${A}/p/a/order/${await newTableCode(owner, tableId)}`);
  const sheet = await addDishAndOpenTheOrder(phone, started.run.productId);
  await sentWithTheAnswerLost(phone, sheet, () => pressSend(phone));
  for (const size of THREE_SIZES) {
    const label = `${size.width}x${size.height}`;
    await phone.setViewportSize(size);
    await expect(sheet.locator('[data-testid=oo-order-sheet-error]')).toBeInViewport();
    await capturedFitting(phone, `online-order-lost-answer-${label}`, label);
  }
  await phone.setViewportSize(THREE_SIZES[0]);

  await pressSend(phone);
  await sentAs(phone, 'pending');
  expect(count(`select id from online_order_order where table_id = '${tableId}'`)).toBe(1);
});

test('ONLINE_ORDER-F05: an order sent again into the table’s open check puts its dish in it once', async () => {
  const { owner, run } = started;
  const tableId = await tableOfTheRun('962');
  const seated = await api<{ order_id: string }>(owner, A, 'POST', '/table/sessions/open', { table_id: tableId });
  expect(seated.status, JSON.stringify(seated.data)).toBe(201);
  await phone.goto(`${A}/p/a/order/${await newTableCode(owner, tableId)}`);
  const sheet = await addDishAndOpenTheOrder(phone, run.productId);
  await sentWithTheAnswerLost(phone, sheet, () => pressSend(phone));

  await pressSend(phone);
  await sentAs(phone, 'accepted');
  expect(count(`select id from sale_orderline where order_id = '${seated.data.order_id}'`)).toBe(1);
});

test('ONLINE_ORDER-F09: a pickup order sent again after a lost answer is one order', async () => {
  test.skip(!later, 'Less than half an hour of today is left on the business’s clock.');
  const orders = `select id from online_order_order where customer_id in (select id from customer_customer where name = '${NAME}')`;
  const before = count(orders);
  await phone.goto(`${A}/p/a/order`);
  const sheet = await addDishAndOpenTheOrder(phone, started.run.productId);
  await sentWithTheAnswerLost(phone, sheet, () => sendPickup(phone, sheet, NAME, later));

  await pressSend(phone);
  await sentAs(phone, 'pending');
  expect(count(orders)).toBe(before + 1);
});
