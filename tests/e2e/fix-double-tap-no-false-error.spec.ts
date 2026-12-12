// A tablet often repeats a tap. On an action that runs at once — a row's icon, a button of the top bar, a button on a
// card — the repeated tap can reach the server once the first has already done the action, which then refuses it:
// there is nothing left to do. The action is done once and no screen says it failed. Each case taps, waits for the
// server's answer and taps again on the same spot before the live list shows the change, as a tablet does.
// Reservations «Confirm», «Seat» and «Complete», Kitchen → Tickets «Fire», Kitchen → Display «Served», a quote's
// «Mark as sent» and, a place of the same kind nobody had listed, Tasks «Complete».
// flow: RESERVATION-F07 RESERVATION-F11 RESERVATION-F12 KITCHEN-F21 KITCHEN-F13 INVOICE-F37 TASK-F06
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { api } from './hub-api';
import { shown } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import { cleanInventory, createProduct, type Product } from './inventory-helpers';
import { deleteQuotes } from './invoice-helpers';
import { bookingOn, cleanUpTagged, guestRowInTheBook, madridDay, reservationStatus } from './reservation-helpers';
import { cleanSales, stamp } from './sale-helpers';
import { ownerPage, post, settled } from './service-helpers';
import { cleanUp as cleanTasks, TAG as TASK } from './task-helpers';
import { toasts } from './toast-helpers';

const RUN = stamp();
const TAG = `E2E Tap2 ${RUN}`;
const CHECK = `e2e tap2 ${RUN}`;
const BOOK = { day: madridDay(2), sentinel: 72, reason: `${TAG} open` };
const booked = bookingOn(BOOK);

let dish: Product;

function cleanKitchen(): void {
  const tickets = `select id from kitchen_ticket where label like 'e2e tap2 %'`;
  psql(
    [
      `delete from printing_printjob where source_app = 'kitchen' and reference in (select number from kitchen_ticket where id in (${tickets}))`,
      `delete from kitchen_logentry where ticket_id in (${tickets})`,
      `delete from kitchen_ticketitem where ticket_id in (${tickets})`,
      `delete from kitchen_ticket where id in (${tickets})`,
    ].join('; '),
  );
}

function cleanUp(): void {
  cleanUpTagged(TAG, BOOK.sentinel);
  cleanKitchen();
  cleanSales();
  cleanInventory();
  deleteQuotes(`select id from invoice_quote where customer_name like '${TAG}%'`);
  cleanTasks();
}

test.beforeAll(async ({ browser }) => {
  cleanUp();
  const { context } = await ownerPage(browser, '/kitchen/tickets');
  dish = await createProduct(context, { name: `${TAG} Burger`, sku: `E2E-TAP2-${RUN}`, price: 1200, tax_category_key: 'restaurant.food' });
  await context.close();
});

test.afterAll(cleanUp);

/** Taps `button` where it is, waits for the server's answer to `route` and taps the same spot again; then waits for every
 *  answer to that route and for the page to settle. Gives the statuses the server answered, in order. */
async function tapTwice(page: Page, button: Locator, route: string): Promise<number[]> {
  const ours = (url: string) => new URL(url).pathname === `/api${route}`;
  const answers: Array<Promise<number>> = [];
  const watch = (sent: { method(): string; url(): string; response(): Promise<{ status(): number } | null> }) => {
    if (sent.method() === 'POST' && ours(sent.url())) answers.push(sent.response().then((r) => r?.status() ?? 0));
  };
  page.on('request', watch);
  try {
    const box = (await button.boundingBox())!;
    const answered = page.waitForResponse((r) => r.request().method() === 'POST' && ours(r.url()));
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await answered;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    const statuses = await Promise.all(answers);
    await settled(page);
    return statuses;
  } finally {
    page.off('request', watch);
  }
}

/** Nothing on the page says the action failed: neither the server's refusal nor an error notice. */
async function noFailureShown(page: Page, refusal: RegExp): Promise<void> {
  await expect(page.getByText(refusal)).toHaveCount(0);
  await expect(page.locator('[data-testid="toast"][data-tone="error"]')).toHaveCount(0);
}

async function ticketFor(context: BrowserContext, n: number): Promise<string> {
  const order = await post<{ id: string }>(context, '/sale/orders', { label: `${CHECK} ${n}` });
  await post(context, '/sale/orders/add_line', { order_id: order.id, product_id: dish.id, quantity: '1' }, 200);
  return (await post<{ id: string }>(context, '/kitchen/tickets/send', { order_id: order.id })).id;
}

const ticketStatus = async (context: BrowserContext, id: string): Promise<string> =>
  (await api<{ status: string }>(context, A, 'GET', `/kitchen/tickets/detail?ticket_id=${id}`)).data.status;

test('RESERVATION-F07, F11, F12: a double tap on «Confirm», «Seat» and «Complete» does each step once and says no error', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/reservation/reservations');
  try {
    const id = await booked(context, `${TAG} Ana`);
    const row = await guestRowInTheBook(page, { ahead: 2, day: BOOK.day }, `${TAG} Ana`);
    await expect(row).toContainText('Pending');
    const refusal = /cannot be (confirmed|seated)|can no longer change|could not change the reservation/i;
    const steps = [
      ['confirm', 'confirmed', 'Confirmed'],
      ['seat', 'seated', 'Seated'],
      ['complete', 'completed', 'Completed'],
    ] as const;
    for (const [step, status, shownAs] of steps) {
      const statuses = await tapTwice(page, row.locator(`[data-testid=reservation-list-row-${id}-${step}]`), `/reservation/reservations/${step}`);
      expect(statuses[0], step).toBe(200);
      expect(await reservationStatus(context, id)).toBe(status);
      await expect(row).toContainText(shownAs);
      await noFailureShown(page, refusal);
    }
  } finally {
    await context.close();
  }
});

test('KITCHEN-F21: a double tap on «Fire» of a ticket to prepare fires it once and says no error', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/kitchen/tickets', { width: 1440, height: 900 });
  try {
    const id = await ticketFor(context, 1);
    await page.reload();
    await shown(page).locator('[data-testid=kitchen-tickets-search] input').fill(`${CHECK} 1`);
    const row = shown(page).locator(`[data-testid=kitchen-tickets-row][data-id="${id}"]`);
    await expect(row).toContainText('To prepare');
    const statuses = await tapTwice(page, row.locator(`[data-testid=kitchen-tickets-row-${id}-start]`), '/kitchen/tickets/start');
    expect(statuses[0]).toBe(200);
    expect(await ticketStatus(context, id)).toBe('preparing');
    await expect(row).toContainText('Preparing');
    await noFailureShown(page, /no longer in the state this action requires/);
  } finally {
    await context.close();
  }
});

test('KITCHEN-F13: a double tap on «Served» of a ready ticket on the display serves it once and says no error', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/kitchen/display', { width: 1440, height: 900 });
  try {
    const id = await ticketFor(context, 2);
    await post(context, '/kitchen/tickets/start', { ticket_id: id }, 200);
    await post(context, '/kitchen/tickets/ready', { ticket_id: id }, 200);
    await page.evaluate(() => localStorage.removeItem('kitchen.display.station'));
    await page.reload();
    const view = shown(page);
    await view.locator('[data-testid=kitchen-display-view-ready]').click();
    const served = view.locator(`[data-testid=kitchen-card-${id}-served]`);
    await expect(served).toBeVisible();
    const statuses = await tapTwice(page, served, '/kitchen/tickets/serve');
    expect(statuses[0]).toBe(200);
    expect(await ticketStatus(context, id)).toBe('served');
    await expect(view.locator(`[data-testid=kitchen-card-${id}-served]`)).toHaveCount(0);
    await noFailureShown(page, /no longer in the state this action requires/);
  } finally {
    await context.close();
  }
});

test('INVOICE-F37: a double tap on «Mark as sent» of a draft quote marks it once, says so once and says no error', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/invoice/quotes', { width: 1440, height: 900 });
  try {
    const made = await post<{ id: string; number: string }>(context, '/invoice/quotes', {
      customer_name: `${TAG} quote`,
      lines: [{ description: 'Hours of work', quantity: '2', unit_price: 4000, tax_rate: '21' }],
    });
    await page.goto(`${A}/invoice/quotes/${made.id}`);
    const sheet = shown(page);
    await expect(sheet.locator('[data-testid=quote-sheet-status]')).toHaveText('Draft');
    const statuses = await tapTwice(page, sheet.locator('[data-testid=quote-sheet-mark-sent]'), '/invoice/quotes/mark_sent');
    expect(statuses[0]).toBe(200);
    await expect(sheet.locator('[data-testid=quote-sheet-status]')).toHaveText('Pending');
    await expect(toasts(page).filter({ hasText: `Quote ${made.number} marked as sent` })).toHaveCount(1);
    await noFailureShown(page, /no longer a draft/);
  } finally {
    await context.close();
  }
});

test('TASK-F06: a double tap on «Complete» of a task in progress completes it once, says so once and says no error', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/task/tasks', { width: 1440, height: 900 });
  try {
    const title = `${TASK} tap2 ${RUN}`;
    const task = await post<{ id: string }>(context, '/task/tasks', { title });
    await post(context, '/task/tasks/set_status', { id: task.id, status: 'in_progress' }, 200);
    await page.reload();
    await shown(page).locator('[data-testid=task-tasks-search] input').fill(title);
    const row = shown(page).locator(`[data-testid=task-tasks-row][data-id="${task.id}"]`);
    await expect(row).toContainText('In Progress');
    const statuses = await tapTwice(page, row.locator(`[data-testid=task-tasks-row-${task.id}-complete]`), '/task/tasks/complete');
    expect(statuses[0]).toBe(200);
    await expect.poll(() => psql(`select status from task_task where id = '${task.id}'`)).toBe('done');
    await expect(toasts(page).filter({ hasText: 'Task completed' })).toHaveCount(1);
    await noFailureShown(page, /already closed/);
  } finally {
    await context.close();
  }
});
