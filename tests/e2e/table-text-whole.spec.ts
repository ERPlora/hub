// flow: PRICING-F01, RESERVATION-F06 — on the QA's tablet, held sideways (1280 px) and upright (800 px), in Roboto, a list
// shows each text of its table whole or puts its column under the row, where it reads whole once the row opens: the
// tariffs, with one valid from one year into the next and its tax the business's own («Según el negocio»), and the
// reservations, with one at a table whose zone has a long name («T3 (ZZA4-Terraza cubierta)»). A tablet shows no title,
// so a text cut with «…» cannot be read there (text-cut.ts).
import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { signedInSpanish } from './login';
import { openWhenFree } from './busy-page';
import { shown } from './page-on-view';
import { psql } from './psql';
import { madridDay, openTheBook } from './reservation-helpers';
import { post } from './service-helpers';
import { A } from './stack';
import { settled } from './still';
import { inRoboto, measureInOneFont } from './one-font';
import { cutTexts } from './text-cut';

/** Sideways with its side menu open, as the QA's tablet showed it: the list keeps about 1000 px. */
const SIZES = [
  { label: 'sideways', width: 1280, height: 761, menuOpen: true },
  { label: 'upright', width: 800, height: 1232, menuOpen: false },
];

const TARIFF = { code: 'ZZA10', name: 'ZZA10-Terraza cubierta' };
const YEAR = new Date().getFullYear();
const VALID = { valid_from: `${YEAR}-12-20`, valid_until: `${YEAR + 1}-01-01` };
/** What the tariff's row says, in Spanish: its validity, its tax, its code and its currency. */
const TARIFF_SAYS = [`20 dic ${YEAR} – 1 ene ${YEAR + 1}`, 'Según el negocio', TARIFF.code, 'EUR'];

const ZONE = 'ZZA4-Terraza cubierta';
const GUEST = 'Concepción Arrieta Benavente';
const BOOK = { sentinel: 64, reason: 'Reservas de la terraza para la prueba de textos enteros' };
/** What the reservation's row says: its table, with its zone, and its phone as Customers writes it. */
const RESERVATION_SAYS = [`T3 (${ZONE})`, '+34 611 100 210'];

const turnedOn: string[] = [];

/** The reservations of the guest or at a table of the zone, also those a run that fell left behind. */
const RESERVATIONS = `select id from reservation_reservation where guest_name = '${GUEST}' or table_id in (select id from table_table where zone_id in (select id from table_zone where name = '${ZONE}'))`;

function removeSeed(): void {
  psql(
    [
      `delete from pricing_pricelist where code = '${TARIFF.code}'`,
      `delete from table_hold where source_ref in (select id::text from (${RESERVATIONS}) as booked)`,
      `delete from reservation_reservation where id in (${RESERVATIONS})`,
      `delete from reservation_timeslot where max_reservations = ${BOOK.sentinel}`,
      `delete from schedule_overrideinterval where override_id in (select id from schedule_override where reason = '${BOOK.reason}')`,
      `delete from schedule_override where reason = '${BOOK.reason}'`,
      `delete from table_table where zone_id in (select id from table_zone where name = '${ZONE}')`,
      `delete from table_zone where name = '${ZONE}'`,
    ].join('; '),
  );
}

/** The tariff and, tomorrow at nine in the evening, the reservation at the zone's table. */
async function seed(context: BrowserContext): Promise<{ tariff: string; reservation: string }> {
  const tariff = await post<{ id: string }>(context, '/pricing/price_lists', { ...TARIFF, ...VALID });
  const zone = await post<{ id: string }>(context, '/table/zones', { name: ZONE });
  const table = await post<{ id: string }>(context, '/table/tables', { zone_id: zone.id, number: 'T3', capacity: 6 });
  const day = madridDay(1);
  await openTheBook(context, { ...BOOK, day });
  const reservation = await post<{ id: string }>(context, '/reservation/reservations', {
    date: day.date,
    time: '21:00',
    party_size: 4,
    guest_name: GUEST,
    guest_phone: '+34611100210',
    table_id: table.id,
  });
  return { tariff: tariff.id, reservation: reservation.id };
}

/** What `testid`'s row `id` says, in the table and, once its arrow opens it, under it; and the texts of the table
 *  that do not read whole. */
async function readRow(page: Page, testid: string, id: string): Promise<{ says: string; cut: unknown[] }> {
  const row = shown(page).locator(`[data-testid=${testid}-row][data-id="${id}"]`);
  await expect(row).toBeVisible();
  await settled(page);
  expect(await inRoboto(page), 'the tablet’s font').toBe(true);
  await settled(page);
  const cut = await cutTexts(page, '', `.ion-page:not(.ion-page-hidden) .data-table:has([data-testid=${testid}-row])`);
  const arrow = shown(page).getByTestId(`${testid}-row-${id}-expand`);
  if (await arrow.count()) {
    await arrow.click();
    await expect(shown(page).locator(`[data-testid=${testid}-row-detail][data-id="${id}"]`)).toBeVisible();
  }
  const detail = shown(page).locator(`[data-testid=${testid}-row-detail][data-id="${id}"]`);
  const under = (await detail.count()) ? await detail.innerText() : '';
  return { says: `${await row.innerText()}\n${under}`, cut };
}

/** Opens the side menu folded to its rail of icons, so the screen keeps the room the menu leaves it. */
async function openSideMenu(page: Page): Promise<void> {
  const folded = page.locator('ion-split-pane.rail');
  if (await folded.count()) await shown(page).getByTestId('topbar-rail').click();
  await expect(folded).toHaveCount(0);
}

test.describe('a list reads its table whole on the tablet, or under the row', () => {
  let ids: { tariff: string; reservation: string };

  test.beforeAll(async ({ browser }) => {
    const { context } = await signedInSpanish(browser, SIZES[0], '/');
    await turnOnMissing(context, A, ['pricing', 'table', 'reservation'], turnedOn);
    removeSeed();
    ids = await seed(context);
    await context.close();
  });

  test.afterAll(async ({ browser }) => {
    removeSeed();
    const { context } = await signedInSpanish(browser, SIZES[0], '/');
    await turnOffTurnedOn(context, A, turnedOn);
    await context.close();
  });

  for (const size of SIZES) {
    test(`PRICING-F01 and RESERVATION-F06: held ${size.label}, the tariff and the reservation read whole`, async ({ browser }) => {
      const { context, page } = await signedInSpanish(browser, size, '/pricing/lists');
      await measureInOneFont(context);
      if (size.menuOpen) await openSideMenu(page);
      const tariff = await readRow(page, 'pricing-lists', ids.tariff);
      expect(tariff.cut, 'no text of the tariffs cut short').toEqual([]);
      for (const text of TARIFF_SAYS) expect(tariff.says, `the tariff says «${text}»`).toContain(text);

      await openWhenFree({ goto: () => page.goto(`/reservation/reservations?search=${encodeURIComponent(GUEST)}`) }, '/reservation/reservations');
      const reservation = await readRow(page, 'reservation-list', ids.reservation);
      expect(reservation.cut, 'no text of the reservations cut short').toEqual([]);
      for (const text of RESERVATION_SAYS) expect(reservation.says, `the reservation says «${text}»`).toContain(text);
      await context.close();
    });
  }
});
