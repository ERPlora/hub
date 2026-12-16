// A tablet often repeats a tap, about 0.15 s after the first. A button that turns off while its action runs still took
// that second tap when the page attended it once the action was done: Printing → Printers «Test» queued two test pages,
// «Remove price» of a price list removed the price and then said «That price no longer exists.», and «Save» of a new
// customer made two cards of the same person. And a list row's action that the page leaves on took it as soon as a
// quick action was done: Reports «Duplicate» made two copies. Each case double taps as the QA's tablet held sideways
// does: the action goes out once and nothing says it failed. The till's «+» and «−» are the other way round: each tap
// counts, also the second of a double tap that lands while the first figure is still being saved.
// flow: PRINTING-F05 PRICING-F08 CUSTOMER-F01 REPORTS-F07 SALE-F01
import { type Browser, expect, type Locator, type Page, test } from '@playwright/test';

import { doubleTap } from './click-landing';
import { cleanUp as cleanCustomers, customersReady, e2eName, inputOf } from './customer-helpers';
import { api } from './hub-api';
import { login, saveSessionForTheSweep } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { cleanPricing, CODE, createProduct, dialog, newList, post, ready, row, stamp, TAG as PRICING } from './pricing-helpers';
import { forgetTagged, printersReady } from './printing-helpers';
import { localOwner } from './reports-local-auth';
import { addToTill, cleanTill, dishForTheTill, openTillCart } from './sale-helpers';
import { rowAction } from './service-helpers';
import { A } from './stack';
import { settled } from './still';
import { toastSaying } from './toast-helpers';

const TAG = 'e2e Tap150';
const RUN = stamp();
/** The QA's Lenovo held sideways, as the native app's window. */
const TABLET = { width: 1280, height: 761 };
const ITEMS = 'pricing-items';

const REPORT = `${TAG} Weekly sales`;

function cleanUp(): void {
  forgetTagged(TAG);
  cleanPricing();
  cleanCustomers();
  const reports = `select id from reports_report where title like '%${TAG} %'`;
  psql([`delete from reports_block where report_id in (${reports})`, `delete from reports_report where id in (${reports})`].join('; '));
}

test.beforeAll(cleanUp);
test.afterAll(cleanUp);
test.afterAll(cleanTill);

/** The owner on `next`, on a touch screen the size of the tablet. */
async function onTablet(browser: Browser, next: string): Promise<{ page: Page; close(): Promise<void> }> {
  const context = await browser.newContext({ baseURL: A, viewport: TABLET, hasTouch: true, locale: 'en-US' });
  const page = await context.newPage();
  await login(page, A, next);
  await saveSessionForTheSweep(context);
  return { page, close: () => context.close() };
}

/** Nothing on the page says the action failed: neither the server's refusal nor an error notice. */
async function noFailureShown(page: Page, refusal?: string): Promise<void> {
  if (refusal) await expect(page.getByText(refusal)).toHaveCount(0);
  await expect(page.locator('[data-testid="toast"][data-tone="error"]')).toHaveCount(0);
}

test('PRINTING-F05: a double tap on «Test» of a printer queues one test page and says no error', async ({ browser }) => {
  const { page, close } = await onTablet(browser, '/printing/printers');
  try {
    const name = `${TAG} Till ${RUN}`;
    const made = await api<{ id: string }>(page.context(), A, 'POST', '/printing/printers', {
      name,
      kind: 'network',
      address: '192.168.77.150',
      usage: 'receipt',
    });
    expect(made.status, JSON.stringify(made.data)).toBe(201);
    await printersReady(page);
    const testButton = shown(page).locator(`[data-testid=printing-printers-row-${made.data.id}-test]`);
    await expect(testButton).toBeVisible();
    await settled(page);

    const statuses = await doubleTap(page, testButton, '/printing/printers/test');

    expect(statuses, 'the test pages the double tap asked for').toEqual([201]);
    expect(psql(`select count(*) from printing_printjob where printer_id = '${made.data.id}'`)).toBe('1');
    await expect(toastSaying(page, `Test page sent to the queue of ${name}.`)).toBeVisible();
    await noFailureShown(page, 'That printer is inactive');
  } finally {
    await close();
  }
});

test('PRICING-F08: a double tap on «Remove price» removes the price once and says no error', async ({ browser }) => {
  const { page, close } = await onTablet(browser, '/pricing/lists');
  try {
    const s = stamp();
    const list = await newList(page, s, 'TAP');
    const name = `${PRICING} Soda ${s}`;
    const soda = await createProduct(page.context(), name, `${CODE}-TAP${s}`, 300);
    const item = await post<{ id: string }>(page.context(), '/pricing/price_items', { price_list_id: list.id, product_id: soda.id, price: 300 });
    await page.goto(`${A}/pricing/lists/${list.id}`);
    await ready(page, ITEMS);
    await rowAction(page, ITEMS, item.id, 'remove');
    const confirm = dialog(page, 'pricing-items-remove');
    await expect(confirm).toContainText(`The price of ${name} from 1 ud will be removed.`);
    await settled(page);

    const statuses = await doubleTap(page, page.locator('[data-testid=pricing-items-remove-submit]'), '/pricing/price_items/remove');

    expect(statuses, 'the removals the double tap asked for').toEqual([200]);
    await noFailureShown(page, 'That price no longer exists.');
    await expect(confirm).toBeHidden();
    await expect(row(page, ITEMS, name)).toHaveCount(0);
    expect(psql(`select count(*) from pricing_priceitem where id = '${item.id}'`)).toBe('0');
  } finally {
    await close();
  }
});

test('CUSTOMER-F01: a double tap on «Save» of a new customer makes one card', async ({ browser }) => {
  const { page, close } = await onTablet(browser, '/customer/customers');
  try {
    await customersReady(page);
    await shown(page).locator('[data-testid=customer-list-add]').click();
    const dialog = page.locator('ion-modal[data-testid=customer-create]');
    const name = e2eName('Tap150');
    await inputOf(dialog, 'customer-form-name').fill(name);
    await settled(page);

    const statuses = await doubleTap(page, dialog.locator('[data-testid=customer-create-submit]'), '/customer/customers');

    expect(statuses, 'the cards the double tap asked for').toEqual([201]);
    expect(psql(`select count(*) from customer_customer where name = '${name}'`)).toBe('1');
    await expect(dialog).toBeHidden();
    await noFailureShown(page);
  } finally {
    await close();
  }
});

test('SALE-F01: two quick taps on «+» of a line of the check ask for two more', async ({ browser }) => {
  const dish = await dishForTheTill(browser, 'Tap150', RUN);
  const { page, close } = await onTablet(browser, '/sale/pos');
  try {
    await addToTill(page, dish);
    const line = shown(page).locator('[data-testid^=pos-line-]').filter({ hasText: dish.name }).first();
    await expect(line).toBeAttached();
    await openTillCart(page);
    const figure = line.locator('[data-testid=pos-qty-field]');
    await expect(figure).toHaveValue('1');
    await settled(page);

    const statuses = await doubleTap(page, line.locator('[data-testid=pos-qty-plus]'), '/sale/orders/update_line', { latencyMs: 0 });

    expect(statuses, 'the figures the two taps asked for').toEqual([200, 200]);
    await expect(figure).toHaveValue('3');
    await noFailureShown(page);
  } finally {
    await close();
  }
});

/** On the till, a line of a new dish of the spec: its figure, and the line, to find its «+» and «−». */
async function tillLine(browser: Browser, page: Page, label: string): Promise<{ line: Locator; figure: Locator }> {
  const dish = await dishForTheTill(browser, label, RUN);
  await addToTill(page, dish);
  const line = shown(page).locator('[data-testid^=pos-line-]').filter({ hasText: dish.name }).first();
  await expect(line).toBeAttached();
  await openTillCart(page);
  const figure = line.locator('[data-testid=pos-qty-field]');
  await expect(figure).toHaveValue('1');
  return { line, figure };
}

test('SALE-F01: two quick taps on «+» of a line ask for two more while the first one is being saved', async ({ browser }) => {
  const { page, close } = await onTablet(browser, '/sale/pos');
  try {
    const { line, figure } = await tillLine(browser, page, 'Tap150Plus');
    await settled(page);

    const statuses = await doubleTap(page, line.locator('[data-testid=pos-qty-plus]'), '/sale/orders/update_line', { late: false });

    expect(statuses, 'the figures the two taps asked for').toEqual([200, 200]);
    await expect(figure).toHaveValue('3');
    await noFailureShown(page);
  } finally {
    await close();
  }
});

test('SALE-F01: two quick taps on «−» of a line ask for two less while the first one is being saved', async ({ browser }) => {
  const { page, close } = await onTablet(browser, '/sale/pos');
  try {
    const { line, figure } = await tillLine(browser, page, 'Tap150Minus');
    await figure.fill('3');
    await figure.press('Enter');
    await expect(figure).toHaveValue('3');
    await settled(page);

    const statuses = await doubleTap(page, line.locator('[data-testid=pos-qty-minus]'), '/sale/orders/update_line', { late: false });

    expect(statuses, 'the figures the two taps asked for').toEqual([200, 200]);
    await expect(figure).toHaveValue('1');
    await noFailureShown(page);
  } finally {
    await close();
  }
});

test('REPORTS-F07: a double tap on «Duplicate» of a report makes one copy', async ({ browser }) => {
  const { context, page } = await localOwner(browser, TABLET, { hasTouch: true });
  try {
    const title = `${REPORT} ${RUN}`;
    const created = await api<{ id: string }>(context, A, 'POST', '/reports/reports', { sources: [{ key: 'sales', params: {} }] });
    expect(created.status, JSON.stringify(created.data)).toBe(201);
    expect((await api(context, A, 'POST', '/reports/reports/save', { id: created.data.id, title })).status).toBe(200);
    await page.goto(`${A}/reports/reports`);
    const duplicate = shown(page).locator(`[data-testid=reports-list-row-${created.data.id}-duplicate]`);
    await expect(duplicate).toBeVisible();
    await settled(page);

    // The copy is made at once, as on a quick connection: the second tap finds the action done.
    const statuses = await doubleTap(page, duplicate, '/reports/reports/duplicate', { latencyMs: 0 });

    expect(statuses, 'the copies the double tap asked for').toEqual([201]);
    expect(psql(`select count(*) from reports_report where title = 'Copy of ${title}'`)).toBe('1');
    await noFailureShown(page, 'The action could not be completed');
  } finally {
    await context.close();
  }
});
