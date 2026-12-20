// flow: APPOINTMENT-F01
// «New appointment» in Spanish, at the three sizes: a text that matches no professional or service says «Sin
// coincidencias», never that the business has none to book; a business with no bookable professional says so, with
// where to add them, before and after typing. What it creates is «E2E NoMatch …», removed before and after; the
// professionals it takes off the agenda for the second test are put back as they were.
import { expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { REVIEW_SIZES, salonCleanUp } from './appointment-helpers';
import { spanishPerson } from './home-helpers';
import { saveSessionForTheSweep } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import { post } from './service-helpers';

const TAG = 'E2E NoMatch';
const RUN = Date.now().toString(36);
const NO_MATCH = 'Sin coincidencias';
const NO_STAFF = 'Todavía no hay profesionales reservables. Dalos de alta en Personal.';

const cleanUp = (): void => void psql(salonCleanUp(TAG).join('; '));

test.beforeAll(async ({ browser }) => {
  cleanUp();
  const { context } = await spanishPerson(browser, REVIEW_SIZES[0]);
  try {
    const service = await post<{ id: string }>(context, '/service/services', {
      name: `${TAG} Corte ${RUN}`,
      price: 2000,
      duration_minutes: 30,
      tax_category_key: 'service.generic',
    });
    const member = await post<{ id: string }>(context, '/staff/members', { first_name: `${TAG} Ana ${RUN}`, last_name: 'López' });
    await post(context, '/service/assignments/assign', { service_id: service.id, member_id: member.id }, 200);
    await saveSessionForTheSweep(context);
  } finally {
    await context.close();
  }
});

test.afterAll(cleanUp);

const form = (page: Page) => page.locator('ion-modal[data-testid=appointment-form]');
const input = (page: Page, testid: string) => form(page).locator(`[data-testid=${testid}] input`);
const listSays = (page: Page, testid: string) => page.locator(`[data-testid=${testid}-empty]`);

async function newAppointment(page: Page): Promise<void> {
  await page.goto(`${A}/appointment/agenda`);
  await shown(page).locator('[data-testid=appointment-list-add]').click();
  await expect(form(page)).toBeVisible();
}

/** Opens the field's list, waits for its first answer, and types `text`. */
async function typeIn(page: Page, testid: string, text: string): Promise<void> {
  await input(page, testid).click();
  await expect(page.locator(`[data-testid=${testid}-loading]`)).toHaveCount(0);
  await input(page, testid).fill(text);
}

for (const size of REVIEW_SIZES) {
  test(`APPOINTMENT-F01 at ${size.label}: a professional or a service that matches nothing says «${NO_MATCH}»`, async ({ browser }) => {
    const { context, page } = await spanishPerson(browser, size);
    try {
      await newAppointment(page);
      await typeIn(page, 'appointment-form-staff', `${TAG} Ana ${RUN}`);
      await expect(page.locator('[data-testid^=appointment-form-staff-option-]')).toHaveCount(1);
      await input(page, 'appointment-form-staff').fill(`${TAG} Anna ${RUN}`);
      await expect(listSays(page, 'appointment-form-staff')).toHaveText(NO_MATCH);
      await capture(page, `APPOINTMENT-F01-staff-no-match-${size.label}`);
      await input(page, 'appointment-form-staff').press('Escape');

      await typeIn(page, 'appointment-form-service-add', 'qqq');
      await expect(listSays(page, 'appointment-form-service-add')).toHaveText(NO_MATCH);
      await capture(page, `APPOINTMENT-F01-service-no-match-${size.label}`);
    } finally {
      await context.close();
    }
  });
}

test.describe('with no bookable professional', () => {
  /** The professionals on the agenda, taken off it while these tests run. Kept in a table, not in memory: a run cut
   *  short leaves them there, and the next one puts them back too. */
  const PARKED = 'e2e_appointment_no_match_parked';

  test.beforeAll(() => {
    psql(
      [
        `create table if not exists ${PARKED} (id uuid)`,
        `insert into ${PARKED} select id from staff_member where is_bookable and status = 'active'`,
        `update staff_member set is_bookable = false where id in (select id from ${PARKED})`,
      ].join('; '),
    );
  });

  test.afterAll(() => {
    psql([`update staff_member set is_bookable = true where id in (select id from ${PARKED})`, `drop table ${PARKED}`].join('; '));
  });

  for (const size of REVIEW_SIZES) {
    test(`APPOINTMENT-F01 at ${size.label}: «Profesional» says there are none and where to add them, typed or not`, async ({ browser }) => {
      const { context, page } = await spanishPerson(browser, size);
      try {
        await newAppointment(page);
        await input(page, 'appointment-form-staff').click();
        await expect(listSays(page, 'appointment-form-staff')).toHaveText(NO_STAFF);
        await input(page, 'appointment-form-staff').fill('qqq');
        await expect(page.locator('[data-testid=appointment-form-staff-loading]')).toHaveCount(0);
        await expect(listSays(page, 'appointment-form-staff')).toHaveText(NO_STAFF);
        await capture(page, `APPOINTMENT-F01-staff-none-${size.label}`);
      } finally {
        await context.close();
      }
    });
  }
});
