// flow: ONLINE_BOOKING-F01 ONLINE_BOOKING-F02 ONLINE_BOOKING-F03 ONLINE_BOOKING-F04 ONLINE_BOOKING-F05 ONLINE_BOOKING-F06 ONLINE_BOOKING-F07 ONLINE_BOOKING-F08 ONLINE_BOOKING-F10 ONLINE_BOOKING-F11
// Every flow of Online booking that has a screen, end to end in each of the three sizes (apps/online_booking/
// WORKBOOK.md), with one screenshot per flow and size (`APP-ONLINE_BOOKING-<flow>-<width>`), against the real
// Appointments, Customers, Services, Staff and Schedules apps: a service of Services that a professional of Staff
// performs and a day Schedules opens. The owner saves the page's settings and switches the service's «Online
// booking» off and on (F07); in the dev preview of the public page a customer books with no preference of
// professional (F01), sees her booking by its link (F10) and cancels it (F11). Three more customers book through
// the same public operations; the inbox searches and filters them (F08), confirms and completes the first (F02,
// F03), marks the one whose time has passed as a no-show (F04), cancels the third with a reason (F05) and deletes
// it (F06). Each size works on a day of its own and books as a visitor of its own (the page's limit counts the
// bookings of one device in an hour). Everything is named «E2E OB …» and removed before and after; the settings
// of Appointments and of this app are read first and put back by API at the end.
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { shot } from './captures';
import { api } from './hub-api';
import { shown, THREE_SIZES as FLOW_VIEWPORTS } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import { aMonday } from './appointment-helpers';
import { setBusinessLogo } from './business-logo';
import { pickDay } from './date-time-fields';
import { expectTextClearOfLabel } from './field-labels';
import { type Cast, cast, fitsAnyToken, keepTheBusiness } from './online-booking-helpers';
import { filterBy, noHorizontalScroll, ownerPage, rowAction, settled } from './service-helpers';
import { expectInOpenedRow, ONE_LOOK } from './opened-row';
import { expectInSight, toastWithId } from './toast-helpers';

const TAG = 'E2E OB';
const RUN = Date.now().toString(36);
const named = (label: string): string => `${TAG} ${label} ${RUN}`;
/** A Spanish mobile unique to the run and to `n` (`6` + eight digits). */
const STAMP = Date.now();
const mobile = (n: number): string => `6${String(STAMP + n * 7919).slice(-8)}`;
/** The visitor (its forwarded address) each size books as: one of its own per run. */
const VISITOR = `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`;

keepTheBusiness(TAG);

interface Booked {
  number: string;
  status: string;
}

/** Books as the public page does (its operation), as the visitor `visitor`: the page counts each device's bookings. */
async function publicBook(context: BrowserContext, visitor: string, who: Cast, start: string, name: string, phone: string): Promise<Booked> {
  const cookies = await context.cookies(A);
  const csrf = cookies.find((c) => c.name === 'csrftoken' && c.domain === new URL(A).hostname)?.value ?? '';
  const res = await context.request.post(`${A}/api/online_booking/public/book`, {
    headers: { 'X-CSRFToken': csrf, Accept: 'application/json', 'X-Forwarded-For': visitor },
    data: { service_ids: [who.service.id], start, name, phone },
  });
  const data = (await res.json()) as Booked;
  expect(res.status(), JSON.stringify(data)).toBe(200);
  return data;
}

const idOf = (number: string): string => psql(`select id from appointment_appointment where number = '${number}'`);
const statusOf = (id: string): string => psql(`select status from appointment_appointment where id = '${id}'`);

/** Waits until the dialog `testid` has finished opening: shown, opaque and inside the viewport (a capture taken
 *  earlier catches its enter animation's first frame, an invisible box over a dimmed page). */
async function presented(page: Page, testid: string): Promise<void> {
  const modal = page.locator(`ion-modal[data-testid=${testid}]`);
  await expect(modal).toHaveClass(/show-modal/);
  await expect
    .poll(() =>
      modal.evaluate((el) => {
        const wrapper = el.shadowRoot?.querySelector('.modal-wrapper');
        if (!wrapper) return false;
        const box = wrapper.getBoundingClientRect();
        return getComputedStyle(wrapper).opacity === '1' && box.height > 0 && box.top >= 0 && box.bottom <= window.innerHeight + 1;
      }),
    )
    .toBe(true);
}

/** Each of `testids` ends inside the window: nothing pushed off its right edge (a scroll container hides it
 *  from the document's own width). */
async function inWindow(page: Page, ...testids: string[]): Promise<void> {
  for (const testid of testids) {
    const right = await shown(page).locator(`[data-testid=${testid}]`).evaluate((el) => el.getBoundingClientRect().right);
    expect(right, `${testid} inside the window`).toBeLessThanOrEqual(page.viewportSize()!.width);
  }
}

/** Every switch of the settings ends inside the window: a long label wraps instead of pushing the form past a
 *  phone's edge (ion-toggle's label is one line by default; the same defect Attendance had, hub#94). */
async function switchesFit(page: Page): Promise<void> {
  const toggles = shown(page).locator('ion-toggle[data-testid^=ob-settings-]');
  expect(await toggles.count()).toBeGreaterThan(0);
  const outside = await toggles.evaluateAll((all, width) =>
    all.filter((el) => el.getBoundingClientRect().right > width).map((el) => `${el.getAttribute('data-testid')} right=${Math.round(el.getBoundingClientRect().right)}`),
  page.viewportSize()!.width);
  expect(outside, 'settings switches pushed past the window').toEqual([]);
}

/** Every customer's name in the inbox fits its cell or ends in «…»: never cut off mid-letter. */
async function namesFit(page: Page): Promise<void> {
  const names = shown(page).locator('[data-testid=ob-bookings-customer-name]');
  expect(await names.count()).toBeGreaterThan(0);
  const cut = await names.evaluateAll((names) =>
    names.filter((el) => el.scrollWidth > el.clientWidth && getComputedStyle(el).textOverflow !== 'ellipsis').map((el) => el.textContent),
  );
  expect(cut, 'customer names cut off without «…»').toEqual([]);
}

/** `row` shows `text`, in it or under it where its status does not fit (a phone). */
const says = (page: Page, row: Locator, text: string) =>
  expectInOpenedRow(page, row, (opened) => expect(opened.getByText(text).first()).toBeVisible(ONE_LOOK));

/** The toast that says the state an action left `name`'s booking in: a phone's row folds «Status» away. */
const tells = (page: Page, name: string, status: string) =>
  expectInSight(toastWithId(page, 'ob-bookings-outcome').filter({ hasText: `${name}'s appointment: ${status}.` }));

/** The inbox row of the booking `number`, by its id: on a phone its number waits under the row. */
const bookingRow = (page: Page, number: string) => shown(page).locator(`[data-testid=ob-bookings-row][data-id="${idOf(number)}"]`);

/** The inbox row of `number`, searched by its number. */
async function inboxRow(page: Page, number: string) {
  const view = shown(page);
  await view.locator('[data-testid=ob-bookings-search] input').fill(number);
  const row = bookingRow(page, number);
  await expect(row).toBeVisible();
  return row;
}

FLOW_VIEWPORTS.forEach((vp, index) => {
  test(`Online booking flows at ${vp.label}: settings, book, see and cancel by link, and the inbox`, async ({ browser }) => {
    const { context, page } = await ownerPage(browser, '/online_booking/bookings', vp);
    const capture = async (flow: string): Promise<void> => {
      await settled(page);
      await page.screenshot({ path: shot(`APP-ONLINE_BOOKING-${flow}-${vp.label}`) });
    };
    const visitor = `${VISITOR}.${index + 1}`;
    await context.setExtraHTTPHeaders({ 'X-Forwarded-For': visitor });
    const day = aMonday(index);
    try {
      const who = await cast(context, named(vp.label), day);

      // ONLINE_BOOKING-F07: the page's settings are saved; its logo is the business's, which a note links to.
      await page.goto('/online_booking/settings');
      let view = shown(page);
      await expect(view.locator('[data-testid=ob-settings-logo-note]')).toContainText('The page’s logo is your business’s.');
      await expect(view.locator('[data-testid=ob-settings-logo-link]')).toHaveAttribute('href', '/settings#business');
      await expect(view.locator('[data-testid=ob-settings-logo-file]')).toHaveCount(0);
      await view.locator('[data-testid=ob-settings-page_title] input').fill(named(`Salon ${vp.label}`));
      await view.locator('[data-testid=ob-settings-save]').click();
      await expect(view.locator('[data-testid=ob-settings-saved]')).toContainText('Settings saved.');
      const saved = await api<{ page_title: string }>(context, A, 'GET', '/online_booking/settings');
      expect(saved.data.page_title).toBe(named(`Salon ${vp.label}`));
      const stored = await setBusinessLogo(context);
      const online = `select allow_online_booking from service_service where id = '${who.service.id}'`;
      const toggle = view.locator(`[data-testid=ob-settings-service-${who.service.id}]`);
      await toggle.scrollIntoViewIfNeeded();
      await toggle.click();
      await expect.poll(() => psql(online)).toBe('f');
      await expect(toggle).toBeEnabled();
      await toggle.click();
      await expect.poll(() => psql(online)).toBe('t');
      await expect(toggle).toBeEnabled();
      await switchesFit(page);
      await capture('ONLINE_BOOKING-F07');

      // The public page shows the business's logo; the development preview then runs the same booking flow.
      await page.goto('/p/a/book');
      view = shown(page);
      await expect(view.locator('[data-testid=ob-preview-business-logo]')).toHaveAttribute('src', stored.url);
      await expect.poll(() => view.locator('[data-testid=ob-preview-business-logo]').evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);

      // ONLINE_BOOKING-F01: the preview of the public page — the service, no preference, the day and a free
      // time, name and mobile; pending (manual confirmation), in the diary, and her card created by her mobile.
      await page.goto('/online_booking/preview');
      view = shown(page);
      await expect(view.locator('[data-testid=ob-preview-title]')).toHaveText(named(`Salon ${vp.label}`));
      await view.locator(`[data-testid=ob-preview-service-${who.service.id}]`).click();
      await pickDay(page, view.locator('[data-testid=ob-preview-day]'), day);
      const ten = view.locator('[data-testid="ob-preview-time-10:00"]');
      await expect(ten).toBeVisible();
      await ten.click();
      const marta = named(`Marta ${vp.label}`);
      await view.locator('[data-testid=ob-preview-name] input').fill(marta);
      await view.locator('[data-testid=ob-preview-phone] input').fill(mobile(10 * index));
      await view.locator('[data-testid=ob-preview-book]').click();
      const booked = view.locator('[data-testid=ob-preview-booked]');
      await expect(booked).toContainText('Booking APT-');
      await expect(booked).toContainText('We have received your booking.');
      const number = ((await booked.textContent()) ?? '').match(/APT-\d{8}-\d{4}/)![0];
      const token = ((await view.locator('[data-testid=ob-preview-token] code').textContent()) ?? '').trim();
      expect(token.length).toBeGreaterThanOrEqual(43);
      await fitsAnyToken(page, view.locator('[data-testid=ob-preview-token] code'), `the booked preview at ${vp.label}`);
      await inWindow(page, 'ob-preview-booked', 'ob-preview-token');
      const appointment = JSON.parse(
        psql(`select row_to_json(a) from (select id, status, source, staff_id, customer_id from appointment_appointment where number = '${number}') a`),
      ) as { id: string; status: string; source: string; staff_id: string; customer_id: string };
      expect([appointment.status, appointment.source, appointment.staff_id]).toEqual(['pending', 'online', who.member.id]);
      expect(psql(`select phone from customer_customer where id = '${appointment.customer_id}'`)).toBe(`+34${mobile(10 * index)}`);
      const agenda = await api<{ status: string; booked_by_customer: boolean }>(context, A, 'GET', `/appointment/appointments/detail?number=${number}`);
      expect([agenda.data.status, agenda.data.booked_by_customer]).toEqual(['pending', true]);
      await capture('ONLINE_BOOKING-F01');

      // ONLINE_BOOKING-F10: her link shows the booking, still cancellable.
      await view.locator('[data-testid=ob-preview-view]').click();
      const status = view.locator('[data-testid=ob-preview-status]');
      await expect(status).toContainText('Pending');
      await expect(status).toContainText(number);
      await capture('ONLINE_BOOKING-F10');

      // ONLINE_BOOKING-F11: she cancels it with her link, within the policy: «the customer asked» in the diary.
      await view.locator('[data-testid=ob-preview-cancel]').click();
      await expect(page.locator('[data-testid=ob-cancel]')).toContainText(`Cancel booking ${number}`);
      await page.locator('[data-testid=ob-cancel-submit]').click();
      await expect(status).toContainText('Cancelled');
      await expect(view.locator('[data-testid=ob-preview-cancel]')).toHaveCount(0);
      await expect(view.locator('[data-testid=ob-preview-booked]')).toHaveCount(0);
      expect(psql(`select status || ' ' || cancelled_by_customer from appointment_appointment where id = '${appointment.id}'`)).toBe('cancelled true');
      await capture('ONLINE_BOOKING-F11');

      // Three more customers book through the page's operation; the third's time is then moved into the past.
      const first = await publicBook(context, visitor, who, `${day}T11:00`, named(`Lucía ${vp.label}`), mobile(10 * index + 1));
      const second = await publicBook(context, visitor, who, `${day}T12:00`, named(`Nora ${vp.label}`), mobile(10 * index + 2));
      const third = await publicBook(context, visitor, who, `${day}T13:00`, named(`Eva ${vp.label}`), mobile(10 * index + 3));
      expect([first.status, second.status, third.status]).toEqual(['pending', 'pending', 'pending']);
      const [firstId, secondId, thirdId] = [first, second, third].map((item) => idOf(item.number));
      // (`\\"end\\"`: the column is a reserved word, quoted inside the shell's double quotes of `psql()`.)
      psql(`update appointment_appointment set start = start - interval '70 days', \\"end\\" = \\"end\\" - interval '70 days' where id = '${thirdId}'`);

      // ONLINE_BOOKING-F08: the inbox, filtered by «Pending» and searched by the run's names.
      await page.goto('/online_booking/bookings');
      view = shown(page);
      await expect(view.locator('[data-testid=ob-bookings-row]').first()).toBeVisible();
      await filterBy(page, 'ob-bookings', 'status', 'Pending');
      await view.locator('[data-testid=ob-bookings-search] input').fill(`${TAG} `);
      for (const item of [first, second, third]) {
        await expect(bookingRow(page, item.number)).toBeVisible();
      }
      await expect(bookingRow(page, number)).toHaveCount(0);
      await noHorizontalScroll(page, `the inbox at ${vp.label}`);
      await namesFit(page);
      await capture('ONLINE_BOOKING-F08');
      await page.goto('/online_booking/bookings');

      // ONLINE_BOOKING-F02: the first one confirmed from its row.
      let row = await inboxRow(page, first.number);
      await says(page, row, 'Pending');
      await rowAction(page, 'ob-bookings', firstId, 'confirm');
      await tells(page, named(`Lucía ${vp.label}`), 'Confirmed');
      await capture('ONLINE_BOOKING-F02');
      await says(page, row, 'Confirmed');
      await expect.poll(() => statusOf(firstId)).toBe('confirmed');

      // ONLINE_BOOKING-F03: and completed.
      await rowAction(page, 'ob-bookings', firstId, 'complete');
      await tells(page, named(`Lucía ${vp.label}`), 'Completed');
      await capture('ONLINE_BOOKING-F03');
      await says(page, row, 'Completed');
      await expect.poll(() => statusOf(firstId)).toBe('completed');

      // ONLINE_BOOKING-F04: the one whose time has passed, marked as a no-show.
      row = await inboxRow(page, third.number);
      await rowAction(page, 'ob-bookings', thirdId, 'no_show');
      await tells(page, named(`Eva ${vp.label}`), 'No-show');
      await capture('ONLINE_BOOKING-F04');
      await says(page, row, 'No-show');
      await expect.poll(() => statusOf(thirdId)).toBe('no_show');

      // ONLINE_BOOKING-F05: the second cancelled from its dialog, with a reason.
      row = await inboxRow(page, second.number);
      await rowAction(page, 'ob-bookings', secondId, 'cancel');
      const dialog = page.locator('[data-testid=ob-cancel]');
      await expect(dialog).toContainText(`Cancel ${named(`Nora ${vp.label}`)}'s booking`);
      await presented(page, 'ob-cancel');
      await dialog.locator('[data-testid=ob-cancel-reason] textarea').fill('Fully booked');
      await expectTextClearOfLabel(dialog.locator('p'), dialog.locator('[data-testid=ob-cancel-reason]'), `cancelling a booking at ${vp.label}`);
      await capture('ONLINE_BOOKING-F05');
      await page.locator('[data-testid=ob-cancel-submit]').click();
      await expect(dialog).toBeHidden();
      await tells(page, named(`Nora ${vp.label}`), 'Cancelled');
      await says(page, row, 'Cancelled');
      expect(psql(`select status || ' ' || cancellation_reason from appointment_appointment where id = '${secondId}'`)).toBe('cancelled Fully booked');

      // ONLINE_BOOKING-F06: and deleted, after its confirmation: gone from the inbox, archived in the diary.
      await rowAction(page, 'ob-bookings', secondId, 'delete');
      const confirm = page.locator('[data-testid=ob-bookings-delete]');
      await expect(confirm).toContainText(`Delete booking ${second.number}?`);
      await presented(page, 'ob-bookings-delete');
      await capture('ONLINE_BOOKING-F06');
      await page.locator('[data-testid=ob-bookings-delete-submit]').click();
      await expect(confirm).toBeHidden();
      await expect(bookingRow(page, second.number)).toHaveCount(0);
      expect(psql(`select deleted_at is not null from appointment_appointment where id = '${secondId}'`)).toBe('t');
    } finally {
      await context.close();
    }
  });
});
