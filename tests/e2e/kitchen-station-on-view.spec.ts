// flow: KITCHEN-F10
// Kitchen → Display on a device that remembers its station, in a kitchen with more stations than fit in their row: the
// chosen one is on view, whole and marked, when the display opens, after a reload, on coming back from another page of
// the app, when the tablet is turned and when another one is chosen, on a phone, a tablet upright and lying down and a
// desktop; also with nothing to cook in it. What a run creates, the stations «E2E Row <run> <n>» and their tickets, is
// deleted after it.
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { cleanTickets } from './kitchen-helpers';
import { FLEET_SIZES, testid } from './page-on-view';
import { psql } from './psql';
import { stamp } from './sale-helpers';
import { capturedFitting } from './screen';
import { ownerPage, post } from './service-helpers';

const RUN = stamp();
const STATIONS = 16;
const TICKETS = 'e2e row ';
const SIZES = [...FLEET_SIZES, { width: 1280, height: 761 }];
const ids: string[] = [];

function cleanRun(): void {
  cleanTickets(TICKETS);
  psql("delete from kitchen_station where name like 'E2E Row %'");
}

/** One dish to cook in each station: the row lists the stations with something on the board. */
async function openStations(context: BrowserContext): Promise<void> {
  for (let n = 1; n <= STATIONS; n++) {
    const station = await post<{ id: string }>(context, '/kitchen/stations', { name: `E2E Row ${RUN} ${n}`, color: '#E03131', sort_order: n });
    const ticket = await post<{ id: string }>(context, '/kitchen/tickets', { label: `${TICKETS}${RUN} ${n}`, items: [{ name: 'Lentil soup' }] });
    psql(`update kitchen_ticketitem set station_id = '${station.id}' where ticket_id = '${ticket.id}'`);
    ids.push(station.id);
  }
}

const row = (page: Page): Locator => testid(page, 'kitchen-display-stations');
const station = (page: Page, index: number): Locator => testid(page, `kitchen-display-station-${ids[index]}`);

/** The station is the one marked and its button is whole inside the row. */
async function onView(page: Page, index: number, when: string): Promise<void> {
  await expect(station(page, index), when).toHaveClass(/segment-button-checked/);
  await expect
    .poll(
      () =>
        station(page, index).evaluate((button) => {
          const b = button.getBoundingClientRect();
          const r = (button.closest('ion-segment') as HTMLElement).getBoundingClientRect();
          return b.width > 0 && b.left >= r.left - 1 && b.right <= r.right + 1;
        }),
      `${when}: the station chosen, whole inside its row`,
    )
    .toBe(true);
}

test.beforeAll(cleanRun);
test.afterAll(cleanRun);

test('KITCHEN-F10: the station this device remembers is on view in its row', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/kitchen/display');
  const last = STATIONS - 1;
  try {
    await openStations(context);
    await page.evaluate((id) => localStorage.setItem('kitchen.display.station', id), ids[last]);
    for (const size of SIZES) {
      const at = `${size.width}x${size.height}`;
      await page.setViewportSize(size);
      await page.reload();
      await onView(page, last, `opened at ${at}`);
      expect(await row(page).evaluate((el) => el.scrollWidth > el.clientWidth), `more stations than fit at ${at}`).toBe(true);
      await capturedFitting(page, `kitchen-station-on-view-${at}`, at);

      await testid(page, 'tab-tickets').click();
      await expect(page).toHaveURL(/\/kitchen\/tickets/);
      await testid(page, 'tab-display').click();
      await onView(page, last, `back from Tickets at ${at}`);

      await station(page, last - 3).click();
      await onView(page, last - 3, `another one chosen at ${at}`);
      await station(page, last).click();
      await onView(page, last, `the last one chosen again at ${at}`);
    }
  } finally {
    await context.close();
  }
});

test('KITCHEN-F10: turning the tablet keeps the station on view, and one with nothing to cook is marked too', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/kitchen/display', { width: 1280, height: 761 });
  const last = STATIONS - 1;
  try {
    if (!ids.length) await openStations(context);
    await page.evaluate((id) => localStorage.setItem('kitchen.display.station', id), ids[last]);
    await page.reload();
    await onView(page, last, 'lying down');
    await page.setViewportSize({ width: 800, height: 1240 });
    await onView(page, last, 'turned upright');

    psql(`delete from kitchen_ticketitem where station_id = '${ids[last]}'`);
    await page.reload();
    await onView(page, last, 'with nothing to cook');
    await expect(testid(page, 'kitchen-display-empty')).toBeVisible();
    await capturedFitting(page, 'kitchen-station-on-view-empty-800x1240', 'nothing to cook');
  } finally {
    await context.close();
  }
});
