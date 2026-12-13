// A tablet often repeats a tap. In Reservations, «Seat» says where the party sat, or why the server refused it; both are
// toasts, so they float over the book without moving its rows. Painted as a notice above the table, each pushed the rows
// down one row and, gone at the next tap, pulled them up again: the repeated tap of a double tap on «Complete» landed on
// the reservation below and completed it too. Here two parties are seated and a third is seated, or refused, its toast on
// screen. Where a row shows «Complete» as its own button (a desk, a tablet held sideways, where the QA saw it), that
// button of the first is tapped twice on the same spot; where the row folds it into «⋮» (a tablet upright, a phone), it
// is picked there. Only that reservation is completed, and no row moves meanwhile.
// flow: RESERVATION-F11 RESERVATION-F12
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { tapTwice } from './click-landing';
import { shown } from './page-on-view';
import { psql } from './psql';
import { cleanUpTagged, guestRowInTheBook, madridDay, openTheBook, reservationStatus } from './reservation-helpers';
import { stamp } from './sale-helpers';
import { ownerPage, post, rowAction } from './service-helpers';
import { toastSaying } from './toast-helpers';

const TAG = `E2E Tap3 ${stamp()}`;
const AHEAD = 3;
const BOOK = { day: madridDay(AHEAD), sentinel: 73, reason: `${TAG} open` };
/** A phone, a tablet upright, the QA's tablet held sideways and a desk; `inRow` where «Complete» is a button of its row. */
const SIZES = [
  { label: '375', width: 375, height: 667, inRow: false },
  { label: '820', width: 820, height: 1180, inRow: false },
  { label: '1280', width: 1280, height: 800, inRow: true },
  { label: '1440', width: 1440, height: 900, inRow: true },
];
const REFUSAL = 'Table 5 (Terrace) is taken right now.';
/** What «Seat» on the third says before the double tap: where the party sat, or the server's refusal. */
const OUTCOMES = [
  { name: 'confirmation', refused: false, says: (guest: string) => `${guest} is seated.` },
  { name: 'refusal', refused: true, says: () => REFUSAL },
];

test.beforeAll(() => cleanUpTagged(TAG, BOOK.sentinel));
// Each size on a book of its own three reservations: what a size leaves would push the next one's rows down.
test.afterEach(() => cleanUpTagged(TAG, BOOK.sentinel));

/** The book open on its day, once per run of the file (a failed test starts the next one in a new worker). */
async function bookOpen(context: BrowserContext): Promise<void> {
  if (psql(`select count(*) from reservation_timeslot where max_reservations = ${BOOK.sentinel}`) === '0') await openTheBook(context, BOOK);
}

/** A pending reservation of `guest` for two at `time` on the day of the book; gives its id. */
async function bookAt(context: BrowserContext, guest: string, time: string): Promise<string> {
  const made = await post<{ id: string }>(context, '/reservation/reservations', {
    guest_name: guest,
    guest_phone: `6${String(Date.now()).slice(-8)}`,
    date: BOOK.day.date,
    time,
    party_size: 2,
  });
  return made.id;
}

/** Where `target` is on the screen, to the pixel. */
const top = async (target: Locator): Promise<number> => Math.round((await target.boundingBox())!.y);

/** How far below the day bar the book starts: what a notice painted between them pushes, whatever the page scrolls. */
const bookDrop = async (page: Page): Promise<number> =>
  (await top(shown(page).locator('[data-testid=reservation-list-search]'))) - (await top(shown(page).locator('[data-testid=reservation-day]')));

/** The server refuses «Seat», as it does when the reservation's table is taken. */
const refuseSeat = (page: Page) =>
  page.route('**/api/reservation/reservations/seat', (route) =>
    route.fulfill({ status: 409, contentType: 'application/json', body: JSON.stringify({ error: { code: 'reservation.table_not_free', message: REFUSAL } }) }),
  );

for (const outcome of OUTCOMES) for (const size of SIZES) {
  const how = size.inRow ? 'a double tap on «Complete»' : '«Complete» from «⋮»';
  test(`RESERVATION-F11, F12 at ${size.label}: with «Seat»'s ${outcome.name} on screen, ${how} completes only that reservation`, async ({ browser }) => {
    const { context, page } = await ownerPage(browser, '/reservation/reservations', { width: size.width, height: size.height });
    const guest = (name: string) => `${TAG} ${size.label} ${outcome.name} ${name}`;
    try {
      await bookOpen(context);
      const first = await bookAt(context, guest('Ana'), '20:00');
      const second = await bookAt(context, guest('Bea'), '20:30');
      const third = await bookAt(context, guest('Cris'), '21:00');
      for (const id of [first, second]) await post(context, '/reservation/reservations/seat', { id }, 200);

      const anaRow = await guestRowInTheBook(page, { ahead: AHEAD, day: BOOK.day }, guest('Ana'));
      await expect(shown(page).locator('[data-testid=reservation-list-row]', { hasText: guest('Bea') })).toBeVisible();
      const complete = anaRow.locator(`[data-testid=reservation-list-row-${first}-complete]`);
      await expect(complete).toHaveCount(size.inRow ? 1 : 0);
      const before = { drop: await bookDrop(page), row: await top(anaRow) };

      if (outcome.refused) await refuseSeat(page);
      await rowAction(page, 'reservation-list', third, 'seat');
      await expect.soft(toastSaying(page, outcome.says(guest('Cris')))).toBeVisible();
      await expect.poll(() => reservationStatus(context, third)).toBe(outcome.refused ? 'pending' : 'seated');
      await capture(page, `RESERVATION-F11-${outcome.name}-toast-${size.width}x${size.height}`);
      expect.soft(await bookDrop(page), `the ${outcome.name} of «Seat» pushed the book down`).toBe(before.drop);

      if (size.inRow) {
        expect.soft(await top(anaRow), `the ${outcome.name} of «Seat» moved the rows`).toBe(before.row);
        const statuses = await tapTwice(page, complete, '/reservation/reservations/complete');
        expect(statuses[0]).toBe(200);
      } else {
        await rowAction(page, 'reservation-list', first, 'complete');
      }
      await expect.poll(() => reservationStatus(context, first)).toBe('completed');
      expect(await reservationStatus(context, second), 'the repeated tap completed the reservation below').toBe('seated');
      expect.soft(await bookDrop(page), 'the book moved under the next action').toBe(before.drop);
    } finally {
      await context.close();
    }
  });
}
