// flow: TAX-F06, REDSYS-F01, APPOINTMENT-F09, APPOINTMENT-F13, ONLINE_BOOKING-F04, RESERVATION-F06, INVOICE-F13,
// PRICING-F02 — hub#4129: a control is never grey without a word. «Root rule» with no root to hang from, «Live» off this
// Hub, the type of a series being edited and «General list» in another currency say why under themselves; No-show
// before its time and «Book appointments» of a paused series can be pressed, and the server's reason shows; «Reserve»
// without a customer or a name says that a customer is fine too. A reason under a control that is off reads whole:
// the control is dimmed, not its helper text. Each reason is captured at the three sizes, a floating notice too, with
// the action pressed where each size keeps it. What a test makes is named `<TAG>…` and taken away after the run, with
// the apps it turned on.
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { aMonday, cleanSalonAndCards, openForACut } from './appointment-helpers';
import { capture } from './captures';
import { pickDay, pickTime } from './date-time-fields';
import { api } from './hub-api';
import { saveSessionForTheSweep } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { THREE_SIZES } from './screen';
import { A } from './stack';
import { ownerPage, post, rowAction } from './service-helpers';
import { cleanUp as cleanTaxes, createRule, freshCategory, listReady, typeSpanishSurcharge } from './tax-helpers';
import { dismissToasts, toastSaying } from './toast-helpers';

const STAMP = Date.now().toString(36);
const TAG = `E2E Off ${STAMP}`;
const SERIES = `E2EOFF${STAMP.toUpperCase()}`;
const DAY = aMonday(2);
const TOO_EARLY = "It is not the appointment's time yet: it cannot be marked as a no-show.";
const PAUSED = 'That repeating appointment is paused: reactivate it to book its appointments.';

let owner: { context: BrowserContext; page: Page };
let salon: Awaited<ReturnType<typeof openForACut>>;
const turnedOn: string[] = [];

test.beforeAll(async ({ browser }) => {
  owner = await ownerPage(browser, '/', { width: 1440, height: 900 });
  await turnOnMissing(owner.context, A, ['tax', 'redsys', 'appointment', 'online_booking', 'reservation'], turnedOn);
  salon = await openForACut(owner.context, TAG, DAY);
  await saveSessionForTheSweep(owner.context);
});

test.afterAll(async () => {
  try {
    cleanSalonAndCards(TAG);
    cleanTaxes();
    psql(`delete from invoice_invoiceseries where code = '${SERIES}'`);
    await turnOffTurnedOn(owner.context, A, turnedOn);
  } finally {
    await owner.context.close();
  }
});

/** `name` captured at the three sizes the fleet checks, with the reason `said` in sight at each. */
async function atEachSize(page: Page, name: string, said: Locator): Promise<void> {
  for (const size of THREE_SIZES) {
    await page.setViewportSize(size);
    await said.scrollIntoViewIfNeeded();
    await expect(said).toBeInViewport();
    await capture(page, `${name}-${size.width}x${size.height}`);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
}

/** The opacity `said` is painted with: its own times that of every box around it, across shadow roots. */
const paintedOpacity = (said: Locator): Promise<number> =>
  said.evaluate((element) => {
    let opacity = 1;
    for (let node: Node | null = element; node; node = node instanceof ShadowRoot ? node.host : node.parentNode) {
      if (node instanceof Element) opacity *= Number(getComputedStyle(node).opacity);
    }
    return opacity;
  });

/** The control off and grey, and the reason under it painted whole, as the helper text of a control that is on. */
async function readsUnderGreyControl(control: Locator, why: Locator, greyPart: string): Promise<void> {
  await expect(control).toHaveJSProperty('disabled', true);
  expect(await paintedOpacity(why), 'the reason is not dimmed with its control').toBe(1);
  const grey = await control.evaluate((host, part) => Number(getComputedStyle(host.shadowRoot!.querySelector(`[part~="${part}"]`)!).opacity), greyPart);
  expect(grey, 'the control itself still looks off').toBeLessThan(0.5);
}

/** `name`, a floating notice: at each of the three sizes `act` presses the action where that size keeps it. */
async function noticeAtEachSize(page: Page, name: string, notice: string, act: () => Promise<void>): Promise<void> {
  for (const size of THREE_SIZES) {
    await page.setViewportSize(size);
    await dismissToasts(page);
    await act();
    await expect(toastSaying(page, notice)).toBeInViewport();
    await capture(page, `${name}-${size.width}x${size.height}`);
  }
  await dismissToasts(page);
  await page.setViewportSize({ width: 1440, height: 900 });
}

/** A customer of the spec booked at `time` on DAY for the spec's cut, by Appointments' API. */
async function bookOnDay(context: BrowserContext, who: string, time: string, source = 'counter') {
  const customer = await post<{ id: string }>(context, '/customer/customers', { name: `${TAG} ${who}`, phone: `6${String(Date.now()).slice(-8)}` });
  const appointment = await post<{ id: string; number: string }>(context, '/appointment/appointments', {
    customer_id: customer.id,
    services: [{ service_id: salon.service.id }],
    staff_id: salon.member.id,
    start: `${DAY}T${time}`,
    source,
  });
  return { ...salon, customer, appointment };
}

test('TAX-F06: with no root that takes a component, «Root rule» says why under itself', async () => {
  const { context, page } = owner;
  const key = await freshCategory(context, 'off');
  await createRule(context, { country_code: 'ES', tax_category_key: key, rate_pct: 0, operation_class: 'exempt', exempt_reason: 'E1' });
  await page.goto(`${A}/tax/rules`);
  await listReady(page, 'rules');
  const dialog = page.locator('ion-modal[data-testid=tax-rule-form]');
  await shown(page).locator('[data-testid=tax-rules-add]').click();
  const root = dialog.locator('[data-testid=tax-rule-form-parent_id]');
  await expect(root.getByText('Choose the country and the category first: the root rules are theirs.')).toBeVisible();
  await typeSpanishSurcharge(page, dialog, key);
  const why = root.getByText(/^There is no root rule to hang a component from: .* admits no component with a rate\.$/);
  await expect(why).toBeVisible();
  await readsUnderGreyControl(root, why, 'wrapper');
  await atEachSize(page, 'tax-rule-no-root', why);
});

test('REDSYS-F01: «Live» is off on a Hub that is not production, and says why beside it', async () => {
  const { page } = owner;
  await page.goto(`${A}/redsys/settings`);
  const live = shown(page).locator('[data-testid=redsys-settings-environment-live]');
  await expect(live).toHaveJSProperty('disabled', true);
  const why = shown(page).locator('[data-testid=redsys-settings-environment-live-why]');
  await expect(why).toHaveText('The live environment can only be chosen in the production Hub.');
  await atEachSize(page, 'redsys-settings-live', why);
});

test('APPOINTMENT-F09: No-show before the appointment’s time can be pressed, and the agenda says why not', async () => {
  const { context, page } = owner;
  const { appointment } = await bookOnDay(context, 'Agenda', '16:00');
  await page.goto(`${A}/appointment/agenda`);
  await pickDay(page, shown(page).locator('[data-testid=appointment-toolbar-calendar]'), DAY);
  await rowAction(page, 'appointment-list', appointment.id, 'no_show');
  const notice = shown(page).locator('[data-testid=appointment-agenda-notice]');
  await expect(notice).toContainText(TOO_EARLY);
  await atEachSize(page, 'appointment-agenda-too-early', notice);
});

test('APPOINTMENT-F13: «Book appointments» of a paused series can be pressed, and it says to reactivate it', async () => {
  const { context, page } = owner;
  const { customer, service, member } = await bookOnDay(context, 'Series', '11:00');
  const created = await post<{ recurring: { id: string } }>(context, '/appointment/recurring', {
    customer_id: customer.id,
    services: [{ service_id: service.id }],
    staff_id: member.id,
    frequency: 'weekly',
    start_date: DAY,
    time: '12:00',
    max_occurrences: 2,
  });
  await post(context, '/appointment/recurring/deactivate', { id: created.recurring.id }, 200);
  await page.goto(`${A}/appointment/agenda`);
  await shown(page).locator('[data-testid=appointment-toolbar-view-series]').click();
  await noticeAtEachSize(page, 'appointment-series-paused', PAUSED, () =>
    rowAction(page, 'appointment-series', created.recurring.id, 'materialize'),
  );
});

test('ONLINE_BOOKING-F04: No-show of a booking whose time has not come can be pressed, and says why not', async () => {
  const { context, page } = owner;
  const { appointment } = await bookOnDay(context, 'Online', '13:00', 'online');
  await page.goto(`${A}/online_booking/bookings`);
  await shown(page).locator('[data-testid=ob-bookings-search] input').fill(appointment.number);
  await expect(shown(page).locator(`[data-testid=ob-bookings-row][data-id="${appointment.id}"]`)).toBeVisible();
  await noticeAtEachSize(page, 'online-booking-too-early', TOO_EARLY, () => rowAction(page, 'ob-bookings', appointment.id, 'no_show'));
});

test('RESERVATION-F06: «Reserve» without a customer or a name says that a customer is fine too, and sends nothing', async () => {
  const { page } = owner;
  const sent: string[] = [];
  page.on('request', (request) => {
    if (request.method() === 'POST' && request.url().includes('/api/reservation/')) sent.push(request.url());
  });
  await page.goto(`${A}/reservation/reservations`);
  await shown(page).locator('[data-testid=reservation-list-add]').click();
  const form = page.locator('ion-modal[data-testid=reservation-form]');
  await form.locator('[data-testid=reservation-form-guest_phone] input').fill(`6${String(Date.now()).slice(-8)}`);
  await pickTime(page, form.locator('[data-testid=reservation-form-time]'), '21:00');
  await form.locator('[data-testid=reservation-form-submit]').click();
  const name = form.locator('[data-testid=reservation-form-guest_name]');
  const why = name.getByText("Say who the reservation is for: a customer, or the guest's name.");
  await expect(why).toBeInViewport();
  await expect(form.getByText('Fill in this field.')).toHaveCount(0);
  expect(sent).toEqual([]);
  await atEachSize(page, 'reservation-new-for-whom', why);
});

test('INVOICE-F13: editing a series, its locked type says that code, type and year stay as created', async () => {
  const { context, page } = owner;
  const created = await api<{ id: string }>(context, A, 'POST', '/invoice/series', { code: SERIES, invoice_type: 'F1', year: new Date().getFullYear(), name: TAG });
  expect(created.status, JSON.stringify(created.data)).toBe(201);
  await page.goto(`${A}/invoice/series`);
  await shown(page).locator('[data-testid=invoice-series-search] input').fill(SERIES);
  await rowAction(page, 'invoice-series', created.data.id, 'edit');
  const type = page.locator('ion-modal[data-testid=invoice-series-form] [data-testid=invoice-series-type]');
  const why = type.getByText('The code, the type and the year do not change once the series is created.');
  await expect(why).toBeVisible();
  await readsUnderGreyControl(type, why, 'wrapper');
  await atEachSize(page, 'invoice-series-type-locked', why);
});

test('PRICING-F02: «General list» in another currency than the business’s says why it is off', async () => {
  const { page } = owner;
  await page.goto(`${A}/pricing/lists`);
  await shown(page).locator('[data-testid=pricing-lists-add]').click();
  const form = page.locator('ion-modal[data-testid=pricing-list-form]');
  await form.locator('[data-testid=pricing-list-form-currency] input').fill('USD');
  const general = form.locator('[data-testid=pricing-list-form-is_default]');
  const why = general.getByText(/^The general list goes in the business's currency \([A-Z]{3}\)\.$/);
  await expect(why).toBeVisible();
  await readsUnderGreyControl(general, why, 'track');
  await atEachSize(page, 'pricing-list-general-currency', why);
});
