// flow: APPOINTMENT-F27
// The agenda's «Lista · Semana» in Spanish, at the three sizes: a search or «Filtrar por estado» that leaves none of
// the week's appointments says that none matches, never that the week has none; with nothing typed the week's
// appointment is there. What it makes is «E2E ListNoMatch …», removed before and after.
import { expect, type Page, test } from '@playwright/test';

import { aMonday, bookACut, openForACut, REVIEW_SIZES, salonCleanUp } from './appointment-helpers';
import { capture } from './captures';
import { spanishPerson } from './home-helpers';
import { saveSessionForTheSweep } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';

const TAG = 'E2E ListNoMatch';
const DAY = aMonday();
const WEEK = `${A}/appointment/agenda?view=list&span=week&date=${DAY}`;
const NONE_MATCH = 'Ninguna cita coincide con la búsqueda o el filtro.';

const cleanUp = (): void => void psql(salonCleanUp(TAG).join('; '));
/** The week's appointment the spec books: on a phone its row shows the time alone, so it is found by its id. */
let booked = '';

test.beforeAll(async ({ browser }) => {
  cleanUp();
  const { context } = await spanishPerson(browser, REVIEW_SIZES[0]);
  try {
    const cut = await openForACut(context, TAG, DAY);
    booked = (await bookACut(context, { tag: TAG, day: DAY, ...cut })).id;
    await saveSessionForTheSweep(context);
  } finally {
    await context.close();
  }
});

test.afterAll(cleanUp);

const ours = (page: Page) => shown(page).locator(`[data-testid=appointment-list-row][data-id="${booked}"]`);
const search = (page: Page) => shown(page).locator('[data-testid=appointment-list-search] input');
const emptySays = (page: Page) => shown(page).locator('[data-testid=appointment-list-empty]');

for (const size of REVIEW_SIZES) {
  test(`APPOINTMENT-F27 at ${size.label}: a search or a status that leaves none of the week says none matches`, async ({ browser }) => {
    const { context, page } = await spanishPerson(browser, size);
    try {
      await page.goto(WEEK);
      await expect(ours(page)).toBeVisible();
      await search(page).fill('ZZQA');
      await expect(emptySays(page)).toHaveText(NONE_MATCH);
      await capture(page, `APPOINTMENT-F27-search-no-match-${size.label}`);
      await search(page).fill('');
      await expect(ours(page)).toBeVisible();

      // A future appointment cannot be a no-show yet, so that status leaves the week with none.
      await page.goto(`${WEEK}&status=no_show`);
      await expect(emptySays(page)).toHaveText(NONE_MATCH);
    } finally {
      await context.close();
    }
  });
}
