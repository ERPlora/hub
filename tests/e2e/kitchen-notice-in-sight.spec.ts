// flow: KITCHEN-F14, KITCHEN-F11, KITCHEN-F17 — Kitchen → Display with more tickets than fit and the board scrolled down:
// what answers the press (the rush notice that did not print, the pass that did not print, the ticket somebody else
// served meanwhile) is read whole, never under the bar of the views and the stations, and again when the next press
// fails the same way. With the printer of its station switched off, at 1440×900, 820×1180 and 375×667.
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import { cleanTickets } from './kitchen-helpers';
import { FLEET_SIZES, testid } from './page-on-view';
import { psql } from './psql';
import { stamp } from './sale-helpers';
import { ownerPage, post } from './service-helpers';
import { A } from './stack';
import { settled } from './still';
import { expectUncovered } from './uncovered';

const NAME = 'E2E unseen';
const RUN = `${NAME} ${stamp()}`;
const TICKETS = 14;

function cleanRun(): void {
  cleanTickets(NAME);
  psql(`delete from kitchen_station where name like '${NAME} %'; delete from printing_printer where name like '${NAME} %'`);
}

test.beforeAll(cleanRun);
test.afterAll(cleanRun);

/** Tickets to cook in two stations whose printer is switched off, the oldest first; their ids. */
async function cookedWithNoPaper(context: BrowserContext, tag: string): Promise<string[]> {
  const printer = await post<{ id: string }>(context, '/printing/printers', { name: `${RUN} ${tag}`, kind: 'network', address: '10.0.0.77', usage: 'kitchen' });
  await post(context, '/printing/printers/update', { printer_id: printer.id, is_active: false }, 200);
  const stations: string[] = [];
  for (const name of ['Grill', 'Cold']) {
    const station = await post<{ id: string }>(context, '/kitchen/stations', { name: `${RUN} ${tag} ${name}`, color: '#E03131' });
    stations.push(station.id);
  }
  const ids: string[] = [];
  for (let n = 0; n < TICKETS; n++) {
    const ticket = await post<{ id: string }>(context, '/kitchen/tickets', { label: `${RUN} ${tag} ${n + 1}`, items: [{ name: 'Lentil soup' }, { name: 'Grilled hake' }] });
    psql(`update kitchen_ticketitem set station_id = '${stations[n % 2]}', destination = 'both', printer_usage = 'kitchen', printer_name = '${RUN} ${tag}' where ticket_id = '${ticket.id}'`);
    ids.push(ticket.id);
  }
  return ids;
}

const card = (page: Page, id: string): Locator => testid(page, `kitchen-card-${id}`);

/** The person down the board, at the card `id`, with the top of the page out of view. */
async function downAt(page: Page, id: string): Promise<void> {
  await card(page, id).evaluate((element) => element.scrollIntoView({ block: 'end' }));
  await settled(page);
  const bar = testid(page, 'kitchen-display').locator('.ep-order-board-bar');
  const first = testid(page, 'kitchen-display-grid');
  const [barBox, gridBox] = [await bar.boundingBox(), await first.boundingBox()];
  expect(gridBox!.y, 'the board is scrolled under its bar').toBeLessThan(barBox!.y + barBox!.height);
}

async function rush(page: Page, id: string): Promise<void> {
  await downAt(page, id);
  await testid(page, `kitchen-card-${id}-more`).click();
  await page.locator(`[data-testid=kitchen-card-${id}-rush]`).click();
}

for (const size of FLEET_SIZES) {
  const at = `${size.width}x${size.height}`;
  test(`KITCHEN-F14, F11, F17: what a press answers is read with the board scrolled down at ${at}`, async ({ browser }) => {
    const { context, page } = await ownerPage(browser, '/kitchen/display', size);
    const before = (await api<{ print_pass: boolean }>(context, A, 'GET', '/kitchen/settings')).data;
    try {
      await post(context, '/kitchen/settings', { print_pass: true }, 200);
      const ids = await cookedWithNoPaper(context, at);
      await page.reload();
      await expect(card(page, ids[TICKETS - 1])).toBeVisible();

      const notPrinted = testid(page, 'kitchen-display-rush-warning');
      await rush(page, ids[TICKETS - 1]);
      await expectUncovered(notPrinted, `at ${at}: the rush notice that did not print`);
      await capture(page, `kitchen-rush-not-printed-${at}`);
      await rush(page, ids[TICKETS - 2]);
      await expect(card(page, ids[TICKETS - 2])).toContainText(/Rush|Urgente/);
      await expectUncovered(notPrinted, `at ${at}: the next one that did not print either`);

      await downAt(page, ids[TICKETS - 3]);
      await testid(page, `kitchen-card-${ids[TICKETS - 3]}-bump`).click();
      await expectUncovered(testid(page, 'kitchen-display-pass-warning'), `at ${at}: the pass that did not print`);

      // Somebody else serves it, and this display has not heard yet.
      await downAt(page, ids[TICKETS - 4]);
      psql(`update kitchen_ticket set status = 'served' where id = '${ids[TICKETS - 4]}'`);
      await testid(page, `kitchen-card-${ids[TICKETS - 4]}-bump`).click();
      await expectUncovered(testid(page, 'kitchen-display-action-error'), `at ${at}: the ticket that is no longer cooked`);
      await capture(page, `kitchen-action-refused-${at}`);
    } finally {
      await post(context, '/kitchen/settings', { print_pass: before.print_pass }, 200);
      await context.close();
    }
  });
}
