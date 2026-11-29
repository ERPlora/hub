// Reservations in Chrome (apps/reservation/WORKBOOK.md), with the real Tables, Sales, Customers and
// Schedules apps: the owner takes a reservation for half an hour from now at a table of the floor plan
// (its card is made in Customers), confirms it — the floor plan shows the table Reserved, an hour before
// —, seats it from the book — the table is Occupied with its check open in Sales — and completes it; and keeps
// the waitlist (add, contacted, convert). It also edits, cancels with a reason, marks a no-show and deletes (F08–F10,
// F20), seats a late party leaving the next reservation of its table Reserved (F11) and, with the book
// open, sees a pending reservation nobody confirmed turn Cancelled the moment the worker releases it (F13). Every screen in
// three viewports, one capture per flow (`APP-RESERVATION-<flow>-<width>`). How the book is set up, Availability and
// Settings (F01–F05), is reservation-book.settings.spec.ts; what both make and take away, reservation-book-helpers.ts.
import { spawnSync } from 'node:child_process';

import { expect, type Locator, type Page, test } from '@playwright/test';

import { pickDay, pickTime } from './date-time-fields';
import { A, api, HUB_DIR, psql, scrolledTo, settled, shot, shown, untilStill } from './helpers';
import { liveStreamsSettled, watchLiveStreams } from './live-streams';
import {
  book,
  bookByApi,
  GUEST,
  madrid,
  openTheBookAroundTheFile,
  roundedUp,
  saysWhy,
  shots,
  SOON,
  SOON_TIME,
  tableId,
  TAG,
  tile,
  TODAY,
  VIEWPORTS,
  WAITING,
  ZONE,
  zoneId,
} from './reservation-book-helpers';
import { ownerPage, pick, post, rowAction } from './service-helpers';

openTheBookAroundTheFile();

// flow: RESERVATION-F06, RESERVATION-F23, RESERVATION-F07, RESERVATION-F11, RESERVATION-F12
test('Take a reservation at a table, confirm it, see it Reserved on the plan, seat it and complete it', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/reservation/reservations');
  try {
    const view = shown(page);
    await expect(view.locator('[data-testid=reservation-day]')).toHaveAttribute('data-day', TODAY.date);

    // «New reservation»: the guest and her phone (Customers makes her card), half an hour from now, table 51.
    await view.locator('[data-testid=reservation-list-add]').click();
    const form = page.locator('[data-testid=reservation-form]');
    await form.locator('[data-testid=reservation-form-guest_name] input').fill(GUEST);
    await form.locator('[data-testid=reservation-form-guest_phone] input').fill(`6${String(Date.now()).slice(-8)}`);
    await pickDay(page, form.locator('[data-testid=reservation-form-date]'), SOON.date);
    await pickTime(page, form.locator('[data-testid=reservation-form-time]'), SOON_TIME);
    await form.locator('[data-testid=reservation-form-party_size] input').fill('3');
    await pick(page, 'reservation-form-table', '51', `51 (${ZONE})`);
    await shots(page, 'RESERVATION-F23', async () => {
      await expect(form.locator('[data-testid=reservation-form-table]')).toBeVisible();
    });
    await shots(page, 'RESERVATION-F06', async () => {
      await expect(form.locator('[data-testid=reservation-form-guest_name]')).toBeVisible();
    });
    await form.locator('[data-testid=reservation-form-submit]').click();
    await expect(form).toBeHidden();

    if (SOON.date !== TODAY.date) await view.locator('[data-testid=reservation-day-next]').click();
    await expect(book(page)).toContainText('Pending');
    await expect(book(page)).toContainText(`51 (${ZONE})`);
    const id = (await book(page).getAttribute('data-id'))!;
    const card = psql(`select count(*) from customer_customer where name = '${GUEST}'`);
    expect(card).toBe('1');

    await rowAction(page, 'reservation-list', id, 'confirm');
    await expect(book(page)).toContainText('Confirmed');
    await shots(page, 'RESERVATION-F07', async () => {
      await expect(book(page)).toBeVisible();
    });

    // The floor plan: the table is held for her and painted Reserved (her time is within the hour).
    await page.goto(`${A}/table/floor-plan`);
    await shown(page).locator(`[data-testid=table-floor-zone-tab-${zoneId}]`).click();
    await expect(tile(page, tableId)).toContainText('Reserved');

    // Back to the book: «Seat» seats the table and opens its check; the plan says Occupied.
    await page.goto(`${A}/reservation/reservations`);
    if (SOON.date !== TODAY.date) await shown(page).locator('[data-testid=reservation-day-next]').click();
    await rowAction(page, 'reservation-list', id, 'seat');
    await expect(shown(page).locator('[data-testid=reservation-list-outcome]')).toContainText(`is seated at table 51 (${ZONE})`);
    await expect(book(page)).toContainText('Seated');
    const seated = await api<{ table_session_id: string | null }>(context, A, 'GET', `/reservation/reservations/detail?id=${id}`);
    expect(seated.data.table_session_id).not.toBeNull();
    await page.goto(`${A}/table/floor-plan`);
    await shown(page).locator(`[data-testid=table-floor-zone-tab-${zoneId}]`).click();
    await expect(tile(page, tableId)).toContainText('Occupied');

    await page.goto(`${A}/reservation/reservations`);
    if (SOON.date !== TODAY.date) await shown(page).locator('[data-testid=reservation-day-next]').click();
    await rowAction(page, 'reservation-list', id, 'complete');
    await expect(book(page)).toContainText('Completed');
    await shots(page, 'RESERVATION-F12', async () => {
      await expect(book(page)).toBeVisible();
    });
  } finally {
    await context.close();
  }
});

// flow: RESERVATION-F14, RESERVATION-F15, RESERVATION-F16
test('Keep the waitlist: add a guest, mark her contacted and convert her into a reservation', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/reservation/waitlist');
  try {
    const view = shown(page);
    await view.locator('[data-testid=reservation-waitlist-add]').click();
    const form = page.locator('[data-testid=reservation-waitlist-form]');
    await form.locator('[data-testid=reservation-waitlist-form-guest_name] input').fill(WAITING);
    await pickDay(page, form.locator('[data-testid=reservation-waitlist-form-date]'), SOON.date);
    await pickTime(page, form.locator('[data-testid=reservation-waitlist-form-preferred_time]'), SOON_TIME);
    await form.locator('[data-testid=reservation-waitlist-form-submit]').click();
    await expect(form).toBeHidden();
    const row = view.locator('[data-testid=reservation-waitlist-row]', { hasText: WAITING });
    await expect(row).toContainText('Waiting');
    await shots(page, 'RESERVATION-F14', async () => {
      await expect(row).toBeVisible();
    });
    const id = (await row.getAttribute('data-id'))!;
    await rowAction(page, 'reservation-waitlist', id, 'contact');
    await expect(row).toContainText('Yes');

    // Somebody who no longer waits is removed, after confirming.
    const gone = await post<{ id: string }>(context, '/reservation/waitlist', {
      guest_name: `${TAG} Mar`,
      date: SOON.date,
      preferred_time: SOON_TIME,
      party_size: 2,
    });
    const goneRow = view.locator(`[data-testid=reservation-waitlist-row][data-id="${gone.id}"]`);
    await expect(goneRow).toBeVisible();
    await shots(page, 'RESERVATION-F15', async () => {
      await expect(row).toContainText('Yes');
    });
    await rowAction(page, 'reservation-waitlist', gone.id, 'remove');
    await page.locator('[data-testid=reservation-waitlist-remove-submit]').click();
    await expect(goneRow).toBeHidden();

    await rowAction(page, 'reservation-waitlist', id, 'convert');
    await expect(row).toContainText('Converted');
    await expect(view.locator('[data-testid=reservation-waitlist-outcome]')).toContainText(`${WAITING} now has a reservation`);
    const booked = await api<{ rows: Array<{ guest_name: string; source: string }> }>(
      context,
      A,
      'GET',
      `/reservation/reservations?search=${encodeURIComponent(WAITING)}`,
    );
    expect(booked.data.rows.map((r) => [r.guest_name, r.source])).toEqual([[WAITING, 'waitlist']]);
    await shots(page, 'RESERVATION-F16', async () => {
      await expect(row).toBeVisible();
    });
  } finally {
    await context.close();
  }
});

// flow: RESERVATION-F08, RESERVATION-F09, RESERVATION-F10, RESERVATION-F20
test('Edit a reservation, cancel one with a reason, mark a no-show and delete one', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/reservation/reservations');
  try {
    const edited = await bookByApi(context, `${TAG} Eva`, SOON_TIME);
    const cancelled = await bookByApi(context, `${TAG} Pau`, SOON_TIME);
    const absent = await bookByApi(context, `${TAG} Rui`, SOON_TIME);
    const view = shown(page);
    if (SOON.date !== TODAY.date) await view.locator('[data-testid=reservation-day-next]').click();
    const rowOf = (id: string) => view.locator(`[data-testid=reservation-list-row][data-id="${id}"]`);
    await expect(rowOf(edited.id)).toBeVisible();

    // Edit: the party grows from 2 to 5 (F08).
    await rowAction(page, 'reservation-list', edited.id, 'edit');
    const form = page.locator('[data-testid=reservation-form]');
    await form.locator('[data-testid=reservation-form-party_size] input').fill('5');
    await shots(page, 'RESERVATION-F08', async () => {
      await expect(form.locator('[data-testid=reservation-form-party_size] input')).toHaveValue('5');
    });
    await form.locator('[data-testid=reservation-form-submit]').click();
    await expect(form).toBeHidden();
    await expect(rowOf(edited.id)).toContainText('5');

    // Cancel with a reason (F09).
    await rowAction(page, 'reservation-list', cancelled.id, 'cancel');
    const reason = page.locator('[data-testid=reservation-step-cancel-reason] textarea');
    await reason.fill('Plans changed');
    await page.locator('[data-testid=reservation-step-cancel-submit]').click();
    await expect(rowOf(cancelled.id)).toContainText('Cancelled');
    const detail = await api<{ cancellation_reason: string }>(context, A, 'GET', `/reservation/reservations/detail?id=${cancelled.id}`);
    expect(detail.data.cancellation_reason).toBe('Plans changed');
    await saysWhy(page, cancelled.id, 'RESERVATION-F09', 'Reason: Plans changed');

    // No-show (F10).
    await rowAction(page, 'reservation-list', absent.id, 'no_show');
    await page.locator('[data-testid=reservation-step-no_show-submit]').click();
    await expect(rowOf(absent.id)).toContainText('No-show');
    await shots(page, 'RESERVATION-F10', async () => {
      await expect(rowOf(absent.id)).toBeVisible();
    });

    // Delete for good, after confirming (F20).
    await rowAction(page, 'reservation-list', edited.id, 'delete');
    await page.locator('[data-testid=reservation-step-delete-submit]').click();
    await expect(rowOf(edited.id)).toBeHidden();
    await shots(page, 'RESERVATION-F20', async () => {
      await expect(rowOf(absent.id)).toBeVisible();
    });
    const deleted = await api(context, A, 'GET', `/reservation/reservations/detail?id=${edited.id}`);
    expect(deleted.status).toBe(404);
  } finally {
    await context.close();
  }
});

/** The release as the worker's pass over the hubs runs it in `a` (`base.worker._serve_hub`): in `a`'s database and on
 *  `a`'s scope, so its notice goes on `a`'s channel. The stack's worker runs no task (`run_worker --databases-only`):
 *  only Reservations' release is made due and run here (another app's task already due is moved to its next time
 *  unrun, as the worker does with an app that is off); the tasks it went through are returned. */
function workerReleases(): string[] {
  const code = [
    'import json',
    'from django.utils import timezone',
    'from live.context import Scope',
    'from base import scheduler',
    'from base.models.scheduler import TaskSchedule',
    'now = timezone.now()',
    'scheduler.sync(now)',
    "TaskSchedule.objects.filter(app_label='reservation', name='release_unconfirmed_reservations').update(next_run=now)",
    "print(json.dumps(scheduler.run_due(now, scope=Scope('host', 'a'), active=frozenset({'reservation'}))))",
  ].join('\n');
  const out = spawnSync('uv', ['run', 'python', 'manage.py', 'shell', '--hub', 'a', '-c', code], { cwd: HUB_DIR, env: process.env, encoding: 'utf8' });
  expect(out.status, `the worker's release: ${out.stderr}`).toBe(0);
  return JSON.parse(out.stdout.trim().split('\n').at(-1) ?? '[]') as string[];
}

// flow: RESERVATION-F13
test('A pending reservation nobody confirmed turns Cancelled on the open book the moment the worker releases it', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/reservation/reservations');
  try {
    // Booked for later, then its time moved an hour back, as a pending one nobody confirmed is when its day comes.
    const stale = await bookByApi(context, `${TAG} Ona`, SOON_TIME);
    expect(stale.status).toBe('pending');
    const past = madrid(-60);
    psql(`update reservation_reservation set date = '${past.date}', time = '${past.time}' where id = '${stale.id}'`);

    const streams = await watchLiveStreams(page);
    await page.reload();
    const view = shown(page);
    await expect(view.locator('[data-testid=reservation-day]')).toHaveAttribute('data-day', TODAY.date);
    if (past.date !== TODAY.date) await view.locator('[data-testid=reservation-day-prev]').click();
    const row = view.locator(`[data-testid=reservation-list-row][data-id="${stale.id}"]`);
    await expect(row).toContainText('Pending');
    // The book's stream is the open one (every subscription answered, none opened since): a new /api/live would read
    // the list again and say Cancelled with no notice at all.
    await liveStreamsSettled(streams);
    const open = streams.length;

    // The quarter of an hour comes: the worker releases it and the book, never reloaded, says so at once (its live
    // notice, over the stream already open; the safety re-read would take five minutes).
    expect(workerReleases()).toContain('reservation.release_unconfirmed_reservations');
    await expect(row).toContainText('Cancelled', { timeout: 15_000 });
    expect(streams.length, 'the release reached the open book without a new /api/live').toBe(open);
    const detail = await api<{ status: string; cancellation_reason: string }>(context, A, 'GET', `/reservation/reservations/detail?id=${stale.id}`);
    expect(detail.data).toMatchObject({ status: 'cancelled', cancellation_reason: 'unconfirmed' });
    await shots(page, 'RESERVATION-F13', async () => {
      // On a phone the book is cards, painted again on the resize: the status, at the card's foot, is brought into view
      // as the new size paints it (`scrolledTo`, hub#1303).
      await expect(row).toContainText('Cancelled');
      await scrolledTo(row.getByText('Cancelled'));
    });
  } finally {
    await context.close();
  }
});

// flow: RESERVATION-F11
test('Seating a party leaves the next reservation of its table held: Reserved again when the party leaves', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/reservation/reservations');
  try {
    // A soon, for 40 minutes, and B right after it, both at a table of their own (52) and confirmed: both already
    // paint it.
    const own = await post<{ id: string }>(context, '/table/tables', { zone_id: zoneId, number: '52', capacity: 4 });
    const first = await bookByApi(context, `${TAG} Ada`, roundedUp(madrid(5).time), { table_id: own.id, duration_minutes: 40 });
    const next = await bookByApi(context, `${TAG} Bea`, roundedUp(madrid(50).time), { table_id: own.id });
    for (const reservation of [first, next]) {
      await post(context, '/reservation/reservations/confirm', { id: reservation.id }, 200);
    }
    const view = shown(page);
    if (madrid(5).date !== TODAY.date) await view.locator('[data-testid=reservation-day-next]').click();
    await rowAction(page, 'reservation-list', first.id, 'seat');
    await expect(view.locator('[data-testid=reservation-list-outcome]')).toContainText(`is seated at table 52 (${ZONE})`);
    expect(psql(`select status from table_hold where source_ref = '${next.id}'`)).toBe('held');

    // A leaves: her empty check is closed and the table is Reserved again, for B.
    const seated = await api<{ table_session_id: string }>(context, A, 'GET', `/reservation/reservations/detail?id=${first.id}`);
    await post(context, '/table/sessions/close', { id: seated.data.table_session_id }, 200);
    await page.goto(`${A}/table/floor-plan`);
    await shown(page).locator(`[data-testid=table-floor-zone-tab-${zoneId}]`).click();
    await expect(tile(page, own.id)).toContainText('Reserved');
    await shots(page, 'RESERVATION-F11', async () => {
      await expect(tile(page, own.id)).toContainText('Reserved');
    });
  } finally {
    await context.close();
  }
});

/** The book's list as cards at the size just set, with the reservation `id` among them. The resize settles first: back
 *  from a phone the list is the table again (#274) and the table folds its actions anew for the new width. Acting
 *  before, the card's «Edit» or the «⋮» of the previous width was taken and then detached under the click, and the
 *  test hung until its timeout (1 run in 2 after the specs of flow). Once picked, the cards stay and never fold. */
async function asCards(page: Page, view: Locator, id: string): Promise<void> {
  await settled(page);
  await view.locator('[data-testid=reservation-list-view-cards]').click();
  await expect(view.locator(`.data-table__cards [data-testid=reservation-list-row][data-id="${id}"]`)).toBeVisible();
}

/** The «when» row of the reservation form shows each label and value whole: none cut by its box or its icon. */
async function expectWholeWhen(form: Locator, size: string): Promise<void> {
  for (const field of ['date', 'time', 'party_size', 'duration_minutes']) {
    const cut = await form.locator(`[data-testid=reservation-form-${field}]`).evaluate((box) => {
      const label = box.querySelector('.label-text');
      const input = box.querySelector('input');
      return {
        label: label === null || label.scrollWidth > label.clientWidth,
        value: input === null || input.scrollWidth > input.clientWidth,
      };
    });
    expect(cut, `${field} at ${size}`).toEqual({ label: false, value: false });
  }
}

/** A Spanish mobile no other run has (nine digits from 6): the local digits the staff type. */
function localPhone(): string {
  return `6${String(Date.now() + Math.floor(Math.random() * 1000)).slice(-8)}`;
}

// flow: RESERVATION-F06 RESERVATION-F08
test('A phone typed without prefix for a chosen card is kept international; one that is not a number is said on its field', async ({ browser }) => {
  // In Spanish, as the business sees it: the owner's session with the language the jump would set.
  const { context, page } = await ownerPage(browser, '/reservation/reservations');
  try {
    await context.addCookies([{ name: 'django_language', value: 'es', domain: new URL(A).hostname, path: '/' }]);
    await page.goto(`${A}/reservation/reservations`);
    await expect(page.locator('html')).toHaveAttribute('lang', /^es/);
    // The owner's Spanish session for the fleet's visual sweep (`ui-clip-sweep.sh --storage-state`), when asked.
    if (process.env.E2E_SAVE_STORAGE_STATE) await context.storageState({ path: process.env.E2E_SAVE_STORAGE_STATE });
    const view = shown(page);
    const guest = `${TAG} Lucía`;
    const card = await post<{ id: string; phone: string }>(context, '/customer/customers', { name: guest, phone: localPhone() });
    const typed = localPhone();

    // «Nueva reserva»: her card chosen in the customer search, and another number typed without prefix.
    await view.locator('[data-testid=reservation-list-add]').click();
    const form = page.locator('[data-testid=reservation-form]');
    await form.locator('[data-testid=customer-search-trigger]').click();
    const search = page.locator('ion-modal[data-testid=customer-search-modal]');
    await search.locator('[data-testid=customer-picker-search] input').fill(guest);
    await search.locator(`[data-testid=customer-picker-result-${card.id}]`).click();
    await expect(search).toBeHidden();
    const phone = form.locator('[data-testid=reservation-form-guest_phone] input');
    await expect(phone).toHaveValue(card.phone);

    // Not a number of its country: the reason is Customers', under «Teléfono», and nothing is booked.
    await phone.fill('600111');
    await pickDay(page, form.locator('[data-testid=reservation-form-date]'), SOON.date);
    await pickTime(page, form.locator('[data-testid=reservation-form-time]'), SOON_TIME);
    await form.locator('[data-testid=reservation-form-party_size] input').fill('2');
    await form.locator('[data-testid=reservation-form-submit]').click();
    const refusal = 'No es un teléfono válido de su país: revisa las cifras o escríbelo con su prefijo internacional (+44…).';
    await expect(form.locator('[data-testid=reservation-form-guest_phone]')).toHaveClass(/ion-invalid/);
    await expect(form.locator('[data-testid=reservation-form-guest_phone]')).toContainText(refusal);
    await expect(form).toBeVisible();
    expect(psql(`select count(*) from reservation_reservation where customer_id = '${card.id}'`)).toBe('0');
    for (const viewport of VIEWPORTS) {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await expect(form).toBeVisible();
      await expect(form.locator('[data-testid=reservation-form-guest_phone]')).toContainText(refusal);
      await expectWholeWhen(form, viewport.label);
      await page.screenshot({ path: shot(`FIX-HUB-RESERVATION-GUEST-PHONE-NOT-NORMALIZED-form-${viewport.label}`), fullPage: true });
    }
    await page.setViewportSize({ width: 1280, height: 860 });

    // Her other number, typed without prefix: kept international, as her card keeps hers.
    await phone.fill(typed);
    await form.locator('[data-testid=reservation-form-submit]').click();
    await expect(form).toBeHidden();
    const saved = psql(`select id || ' ' || guest_phone from reservation_reservation where customer_id = '${card.id}'`).split(' ');
    expect(saved[1]).toBe(`+34${typed}`);
    const id = saved[0];

    // Open it again (F08): the phone it shows is the international one; another bad one changes nothing.
    if (SOON.date !== TODAY.date) await view.locator('[data-testid=reservation-day-next]').click();
    const row = view.locator(`[data-testid=reservation-list-row][data-id="${id}"]`);
    await expect(row).toContainText('Pendiente');
    // The book paints it as Customers does, grouped. The desk table may fold the Phone column (low priority) away, so
    // at each size the reservation is read in its card, which shows every field.
    const grouped = `+34 ${typed.slice(0, 3)} ${typed.slice(3, 6)} ${typed.slice(6)}`;
    await page.setViewportSize({ width: 1440, height: 900 });
    await expect(row).toContainText(grouped);
    for (const viewport of VIEWPORTS) {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await asCards(page, view, id);
      await expect(row).toContainText(grouped);
      await expect(row).not.toContainText(`+34${typed}`);
      await row.scrollIntoViewIfNeeded();
      await untilStill(page);
      await page.screenshot({ path: shot(`FIX-HUB-RESERVATION-GUEST-PHONE-NOT-NORMALIZED-${viewport.label}`), fullPage: true });
    }
    // Opened from its card at each size, as a phone, a tablet and a desktop open it (a card never folds its actions
    // into «⋮», which a resize repaints; `asCards`): the field keeps what is sent (E.164).
    for (const viewport of VIEWPORTS) {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await asCards(page, view, id);
      await rowAction(page, 'reservation-list', id, 'edit');
      await expect(form).toBeVisible();
      await expect(phone).toHaveValue(`+34${typed}`);
      await expectWholeWhen(form, viewport.label);
      await page.screenshot({ path: shot(`FIX-HUB-RESERVATION-GUEST-PHONE-NOT-NORMALIZED-edit-${viewport.label}`), fullPage: true });
      await form.locator('[data-testid=reservation-form-cancel]').click();
      await expect(form).toBeHidden();
    }
    await page.setViewportSize({ width: 1280, height: 860 });
    await asCards(page, view, id);
    await rowAction(page, 'reservation-list', id, 'edit');
    await phone.fill('600111');
    await form.locator('[data-testid=reservation-form-submit]').click();
    await expect(form.locator('[data-testid=reservation-form-guest_phone]')).toContainText(refusal);
    expect(psql(`select guest_phone from reservation_reservation where id = '${id}'`)).toBe(`+34${typed}`);
  } finally {
    await context.close();
  }
});

// flow: RESERVATION-F13
// hub#862: a pending reservation the book released because nobody confirmed it says so next to «Cancelled», in the row,
// in the card and on top of its panel. The release is run by hand (`release_unconfirmed`, safe so: the worker's pass in
// `a` is hub#551's test); its time moved an hour back first, as a pending one nobody confirmed is when its day comes.
test('A reservation the book released says «Released: never confirmed» next to «Cancelled»', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/reservation/reservations');
  try {
    const stale = await bookByApi(context, `${TAG} Iris`, SOON_TIME);
    const past = madrid(-60);
    psql(`update reservation_reservation set date = '${past.date}', time = '${past.time}' where id = '${stale.id}'`);
    const released = await post<{ released: number }>(context, '/reservation/reservations/release_unconfirmed', {}, 200);
    expect(released.released).toBeGreaterThanOrEqual(1);
    const detail = await api<{ status: string; cancellation_reason: string }>(context, A, 'GET', `/reservation/reservations/detail?id=${stale.id}`);
    expect(detail.data).toMatchObject({ status: 'cancelled', cancellation_reason: 'unconfirmed' });

    await page.reload();
    if (past.date !== TODAY.date) await shown(page).locator('[data-testid=reservation-day-prev]').click();
    await saysWhy(page, stale.id, 'RESERVATION-F13-reason', 'Released: never confirmed');
  } finally {
    await context.close();
  }
});
