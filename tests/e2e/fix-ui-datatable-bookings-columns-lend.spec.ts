// flow: ONLINE_BOOKING-F08 — at 1280×720 the inbox of Online bookings cut the professional's header («PROFESION…») and
// the service («Corte de mu…») while «No.» and «Time» had room to spare: «Time» kept a fixed width three times its
// text, so the list had nothing to lend to the columns about to be cut. And «Booked» cut its day and time in both
// languages («Nov 27, 202…», «27 nov 2026…»): a date with its time is never cut, and the list has room for it whole.
import { expect, type Locator, type Page, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { capture, record } from './captures';
import { signedInSpanish } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import { untilStill } from './still';
import { aMonday, openForACut, salonCleanUp } from './appointment-helpers';
import { cardDeletes } from './customer-helpers';
import { ownerPage, post } from './service-helpers';
import { expectWhole, steady } from './table-columns';

const KEY = 'FIX-UI-DATATABLE-BOOKINGS-COLUMNS-LEND';
const TAG = 'E2B';
const SIZE = { width: 1280, height: 720 };
const INBOX = '/online_booking/bookings';
const CUSTOMERS = ['Rosa Campos', 'Marta Díaz'];
const DAY = aMonday(2);
/** When the run's bookings came in: an hour of two figures, the widest a day and its time get in English. */
const BOOKED_AT = '2026-11-27 22:39:00 Europe/Madrid';
const turnedOn: string[] = [];

function cleanUp(): void {
  psql([...salonCleanUp(TAG), ...cardDeletes(`select id from customer_customer where name like '${TAG}%'`)].join('; '));
}

test.beforeAll(async ({ browser }) => {
  cleanUp();
  const { context } = await ownerPage(browser, INBOX);
  try {
    await turnOnMissing(context, A, ['online_booking'], turnedOn);
    const { service, member } = await openForACut(context, TAG, DAY, 'Gil');
    for (const [index, name] of CUSTOMERS.entries()) {
      const customer = await post<{ id: string }>(context, '/customer/customers', { name: `${TAG} ${name}` });
      await post(context, '/appointment/appointments', {
        customer_id: customer.id,
        services: [{ service_id: service.id }],
        staff_id: member.id,
        start: `${DAY}T1${index}:00`,
        source: 'online',
      });
    }
    psql(`update appointment_appointment set created_at = '${BOOKED_AT}' where customer_id in (select id from customer_customer where name like '${TAG}%')`);
  } finally {
    await context.close();
  }
});

test.afterAll(async ({ browser }) => {
  cleanUp();
  const { context } = await ownerPage(browser, '/');
  await turnOffTurnedOn(context, A, turnedOn);
  await context.close();
});

/** The inbox with the run's bookings only, searched by its tag. */
async function inbox(page: Page): Promise<Locator> {
  const view = shown(page);
  await view.locator('[data-testid=ob-bookings-search] input').fill(`${TAG} `);
  await expect(view.locator('[data-testid=ob-bookings-customer-name]')).toHaveCount(CUSTOMERS.length);
  await untilStill(page);
  return view.locator('.data-table').first();
}

for (const lang of ['en', 'es'] as const) {
  test(`UI DataTable bookings at 1280 (${lang}): every header and cell of the Online bookings inbox is whole`, async ({ browser }) => {
    const { context, page } = lang === 'en' ? await ownerPage(browser, INBOX, SIZE) : await signedInSpanish(browser, SIZE, INBOX);
    try {
      const seen = await steady(await inbox(page));
      record(`${KEY}-${lang}`, seen);
      expectWhole(seen, lang === 'en' ? ['Professional', 'Booked'] : ['Profesional', 'Reservada']);
      await capture(page, `${KEY}-${lang}`);
    } finally {
      await context.close();
    }
  });
}
