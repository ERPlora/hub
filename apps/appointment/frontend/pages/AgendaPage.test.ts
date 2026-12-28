// Appointments → Agenda (WORKBOOK «Pantallas · Agenda»): the bar, and «List», «By professional» (day or
// week) or «Repeating», all live on the business's clock. The page follows the day's (or the week's)
// appointments — every one of them, in windows of 100 —, the agenda's rows, the blocks and the bookings
// to confirm; a tapped slot books there, an appointment opens its panel, a drag moves it, a stretch
// changes its length, and the row actions run. An employee sees her own agenda, and is told when her
// account has no staff record.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { LanesOut } from '../operations/agenda';
import type { AppointmentRow } from '../operations/appointments';
import { appointmentRow } from '../__tests__/rows';
import type { SettingsOut } from '../operations/settings';

import { withFirstEntries } from '../../../../base/frontend/__tests__/app-menu';
import { memoryStorage } from '../../../../base/frontend/__tests__/mount-base';
import {
  EMPLOYEE,
  itPaintsTheTabsItsSessionOpens,
  mountAppointment,
  OWNER,
  page,
  settle,
  tabsOf,
} from '../__tests__/mount-appointment';
import AgendaToolbar from '../components/AgendaToolbar.vue';
import AppointmentFormModal from '../components/AppointmentFormModal.vue';
import AppointmentList from '../components/AppointmentList.vue';
import DayGrid from '../components/DayGrid.vue';
import GridZoom from '../components/GridZoom.vue';
import SeriesList from '../components/SeriesList.vue';
import WeekBoard from '../components/WeekBoard.vue';
import { ZOOM_KEY } from '../composables/useGridZoom';
import AgendaPage from './AgendaPage.vue';
import { listFillProblems } from '../../../../frontend/testing/list-fill';
import { errorFrame } from '../../../../packages/ui/src/sdk/__tests__/live-harness';

const LIST = 'appointment.appointment.list';
const SETTINGS: SettingsOut = {
  default_duration: 60,
  min_booking_notice: 60,
  max_advance_booking: 90,
  allow_overlapping: true,
  allow_customer_cancellation: true,
  cancellation_notice_hours: 24,
  calendar_start_hour: 9,
  calendar_end_hour: 19,
  slot_interval: 15,
  auto_confirm_online: true,
  offer_rebooking: true,
  timezone: 'Europe/Madrid',
};
const LANES: LanesOut = {
  rows: [{ staff_id: 's1', name: 'Ana López', color: '', takes_bookings: true }],
  unassigned: 0,
  own_staff_id: null,
  sees_everyone: true,
  timezone: 'Europe/Madrid',
};
const row = (id: string, over: Partial<AppointmentRow> = {}): AppointmentRow => appointmentRow({ id, number: `APT-${id}`, ...over });

async function setup(session = OWNER, path = '/appointment/agenda') {
  const m = await mountAppointment(AgendaPage, { session, path });
  await m.live();
  await m.result('appointment.settings.get', SETTINGS);
  await m.reopen();
  const toolbar = () => m.wrapper.findComponent(AgendaToolbar);
  const today = () => toolbar().props('today') as string;
  return { ...m, toolbar, today };
}

/** «By professional · Day» with its lanes loaded and a move or stretch answered: the drag and the grip share it. */
async function staffDayWithABlock() {
  const s = await setup();
  s.toolbar().vm.$emit('update:view', 'staff');
  await settle();
  await s.result('appointment.agenda.lanes', LANES);
  s.answer(200, row('a1'));
  return s;
}

/** Who may see the agenda but book nothing. */
const EMPLOYEE_WITHOUT_BOOKING = {
  ...EMPLOYEE,
  permissions: EMPLOYEE.permissions.filter((p) => !p.startsWith('appointment.add_')),
};

// The browser's storage, where the agenda's size is kept (the test environment has none).
beforeEach(() => vi.stubGlobal('localStorage', memoryStorage()));
afterEach(() => vi.unstubAllGlobals());

describe('AgendaPage', () => {
  it('follows today’s appointments on the business’s clock, its rows, its blocks and what waits for confirmation', async () => {
    const s = await setup();
    const day = s.today();
    expect(day).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(s.params(LIST)).toEqual([{ date_from: day, date_to: day, sort: 'start', limit: 100, offset: 0 }]);
    expect(s.params('appointment.agenda.lanes')).toEqual([{ date_from: day, date_to: day }]);
    expect(s.params('appointment.blocked_time.list')).toEqual([{ date_from: day, date_to: day, limit: 100 }]);
    expect(s.params('appointment.appointment.count_to_confirm')).toEqual([{}]);
    // One of the day on screen: the list shows only the range's appointments.
    const today = row('a1', { start: `${day}T10:00:00+01:00`, end: `${day}T10:30:00+01:00` });
    await s.result(LIST, { ...page([today], 1, 100), timezone: 'Europe/Madrid' });
    expect(s.wrapper.findComponent(AppointmentList).props('rows')).toEqual([today]);
  });

  it('hands the list the read of its appointments, with the status it filters by, for its «Download»', async () => {
    const s = await setup();
    const day = s.today();
    s.toolbar().vm.$emit('update:status', 'pending');
    await settle();
    expect(s.wrapper.findComponent(AppointmentList).props('listQuery')).toEqual({
      operation: LIST,
      params: { date_from: day, date_to: day, sort: 'start', status: 'pending' },
    });
    s.toolbar().vm.$emit('update:onlyToConfirm', true);
    await s.reopen();
    expect(s.wrapper.findComponent(AppointmentList).props('listQuery')).toBeUndefined();
  });

  it('asks every window when a day has more than a hundred appointments', async () => {
    const s = await setup();
    await s.result(LIST, { ...page([row('a1')], 230, 100), timezone: 'Europe/Madrid' });
    await s.reopen();
    expect(s.params(LIST).map((params) => params.offset)).toEqual([0, 100, 200]);
  });

  // APPOINTMENT-F28: a tap on the device's notice opens the agenda on the appointment's day (`?date=`), also when the
  // agenda is already open; a date that does not read leaves it on today.
  async function openOn(path: string) {
    const m = await mountAppointment(AgendaPage, { session: OWNER, path });
    await m.live();
    await m.result('appointment.settings.get', SETTINGS);
    await m.reopen();
    return m;
  }

  it('opens on the day the address names, and moves to the next one a tap names', async () => {
    const m = await openOn('/appointment/agenda?date=2026-12-01');
    expect(m.params(LIST)).toEqual([{ date_from: '2026-12-01', date_to: '2026-12-01', sort: 'start', limit: 100, offset: 0 }]);

    await m.router.push('/appointment/agenda?date=2026-12-05');
    await m.reopen();

    expect(m.params(LIST)).toEqual([{ date_from: '2026-12-05', date_to: '2026-12-05', sort: 'start', limit: 100, offset: 0 }]);
  });

  it.each(['/appointment/agenda?date=tomorrow', '/appointment/agenda?date=2026-13-45'])(
    'a date that does not read leaves it on today (%s)',
    async (path) => {
      const m = await openOn(path);
      const today = m.wrapper.findComponent(AgendaToolbar).props('today') as string;
      expect(m.params(LIST)[0]).toMatchObject({ date_from: today, date_to: today });
    },
  );

  // APPOINTMENT-F03, hub#2640: «N to confirm» counts the bookings to confirm of any day, and lists those same ones with
  // their day, read from the same query; they leave the list once confirmed.
  const TO_CONFIRM = 'appointment.appointment.list_to_confirm';
  const tomorrows = row('p1', { status: 'pending', booked_by_customer: true, start: '2026-10-20T12:00:00+02:00' });

  it('«N to confirm» lists every booking to confirm, whatever its day, and «Back to the agenda» leaves it', async () => {
    const s = await setup();
    expect(s.params(TO_CONFIRM)).toEqual([]);
    s.toolbar().vm.$emit('update:onlyToConfirm', true);
    await s.reopen();
    expect(s.params(TO_CONFIRM)).toEqual([{ limit: 100, offset: 0 }]);
    await s.result(TO_CONFIRM, { ...page([tomorrows], 1, 100), timezone: 'Europe/Madrid' });
    expect(s.toolbar().props('onlyToConfirm')).toBe(true);
    expect(s.wrapper.findComponent(AppointmentList).props()).toMatchObject({
      rows: [tomorrows],
      withDate: true,
      canAdd: false,
      emptyMessage: 'No appointments left to confirm.',
    });
    expect(s.find('appointment-to-confirm-notice').text()).toContain('the appointments waiting for your confirmation, whatever their day');

    await s.find('appointment-to-confirm-back').trigger('click');
    await s.clock.advance(2000);
    await s.reopen();
    expect(s.toolbar().props('onlyToConfirm')).toBe(false);
    expect(s.params(TO_CONFIRM)).toEqual([]);
    expect(s.wrapper.findComponent(AppointmentList).props('withDay')).toBe(false);
  });

  it('a booking confirmed from that list is sent, and the list follows without it', async () => {
    const s = await setup();
    s.toolbar().vm.$emit('update:onlyToConfirm', true);
    await s.reopen();
    await s.result(TO_CONFIRM, { ...page([tomorrows], 1, 100), timezone: 'Europe/Madrid' });
    s.answer(200, { ...tomorrows, status: 'confirmed' });
    s.wrapper.findComponent(AppointmentList).vm.$emit('action', { actionId: 'confirm', row: tomorrows });
    await settle();
    expect(s.sent().at(-1)).toMatchObject({ path: '/api/appointment/appointments/confirm', body: { id: 'p1' } });
    await s.result(TO_CONFIRM, { ...page([], 0, 100), timezone: 'Europe/Madrid' });
    expect(s.wrapper.findComponent(AppointmentList).props('rows')).toEqual([]);
  });

  it('the bell’s «Confirm the appointments» opens that list, also when the agenda is already open', async () => {
    const m = await openOn('/appointment/agenda?to_confirm=1');
    expect(m.params(TO_CONFIRM)).toEqual([{ limit: 100, offset: 0 }]);
    expect(m.router.currentRoute.value.query).toEqual({});

    m.find('appointment-to-confirm-back').trigger('click');
    await m.clock.advance(2000);
    await m.reopen();
    expect(m.params(TO_CONFIRM)).toEqual([]);
    await m.router.push('/appointment/agenda?to_confirm=1');
    await m.reopen();
    expect(m.params(TO_CONFIRM)).toEqual([{ limit: 100, offset: 0 }]);
  });

  it('filters by status and steps the day', async () => {
    const s = await setup();
    s.toolbar().vm.$emit('update:status', 'pending');
    // Each pick reaches the address before the next one: nobody taps two controls in the same instant.
    await settle();
    s.toolbar().vm.$emit('update:day', '2026-12-01');
    await s.reopen();
    expect(s.params(LIST)).toEqual([{ date_from: '2026-12-01', date_to: '2026-12-01', sort: 'start', status: 'pending', limit: 100, offset: 0 }]);
  });

  it('the status filtered by goes to the address, and a reload or a link opens the agenda with it', async () => {
    const s = await setup();
    s.toolbar().vm.$emit('update:status', 'pending');
    await settle();
    expect(s.router.currentRoute.value.fullPath).toBe('/appointment/agenda?status=pending');
    s.toolbar().vm.$emit('update:status', '');
    await settle();
    expect(s.router.currentRoute.value.fullPath).toBe('/appointment/agenda');
    const again = await setup(OWNER, '/appointment/agenda?status=cancelled');
    expect(again.toolbar().props('status')).toBe('cancelled');
    expect(again.params(LIST)).toEqual([expect.objectContaining({ status: 'cancelled' })]);
  });

  // hub#5071: the status filter is read by the server, so the list's rows come back already filtered.
  it('an empty list says none matches while a status is filtered by, and that the day has none without it', async () => {
    const filtered = await setup(OWNER, '/appointment/agenda?status=cancelled');
    await filtered.result(LIST, { ...page([], 0, 100), timezone: 'Europe/Madrid' });
    expect(filtered.wrapper.get('[data-testid="appointment-list-empty"]').text()).toBe('No appointments match your search or filter.');
    const all = await setup();
    await all.result(LIST, { ...page([], 0, 100), timezone: 'Europe/Madrid' });
    expect(all.wrapper.get('[data-testid="appointment-list-empty"]').text()).toBe('No appointments for this day.');
  });

  it('«By professional» paints the day grid with the calendar window, and a week the week board', async () => {
    const s = await setup();
    s.toolbar().vm.$emit('update:view', 'staff');
    await settle();
    await s.result('appointment.agenda.lanes', LANES);
    const grid = s.wrapper.findComponent(DayGrid);
    expect(grid.props()).toMatchObject({ startHour: 9, endHour: 19, slotInterval: 15, lanes: LANES.rows, canBook: true, canMove: true });
    s.toolbar().vm.$emit('update:span', 'week');
    await settle();
    s.toolbar().vm.$emit('update:day', '2026-10-21');
    await s.reopen();
    expect(s.params(LIST)[0]).toMatchObject({ date_from: '2026-10-19', date_to: '2026-10-25' });
    await s.result('appointment.agenda.lanes', LANES);
    expect(s.wrapper.findComponent(WeekBoard).props('days')).toHaveLength(7);
  });

  // APPOINTMENT-F29: the size of «By professional · Day», remembered on this device; the week board has none.
  it('«By professional · Day» zooms in and out, and this device keeps the size', async () => {
    const s = await setup();
    s.toolbar().vm.$emit('update:view', 'staff');
    await settle();
    await s.result('appointment.agenda.lanes', LANES);
    expect(s.wrapper.findComponent(DayGrid).props('pxPerMinute')).toBe(2);
    s.wrapper.findComponent(GridZoom).vm.$emit('zoomIn');
    await settle();
    expect(s.wrapper.findComponent(DayGrid).props('pxPerMinute')).toBe(3);
    expect(localStorage.getItem(ZOOM_KEY)).toBe('3');
    expect(s.wrapper.findComponent(GridZoom).props()).toEqual({ canZoomIn: true, canZoomOut: true });
    s.toolbar().vm.$emit('update:span', 'week');
    await settle();
    expect(s.wrapper.findComponent(GridZoom).exists()).toBe(false);

    const again = await setup(EMPLOYEE_WITHOUT_BOOKING);
    again.toolbar().vm.$emit('update:view', 'staff');
    await settle();
    await again.result('appointment.agenda.lanes', LANES);
    expect(again.wrapper.findComponent(DayGrid).props('pxPerMinute'), 'without the right to book, too').toBe(3);
    expect(again.wrapper.findComponent(GridZoom).exists()).toBe(true);
  });

  // When the agenda's rows cannot load, «By professional» says so with «Retry» instead of hiding the day's appointments
  // without a word.
  it('«By professional» whose rows cannot load says so and retries', async () => {
    const s = await setup();
    s.toolbar().vm.$emit('update:view', 'staff');
    await settle();
    s.net.lastStream().push(errorFrame(s.subId('appointment.agenda.lanes'), 'internal_error'));
    await settle();
    expect(s.find('appointment-agenda-lanes-error').exists()).toBe(true);
    expect(s.wrapper.findComponent(DayGrid).exists()).toBe(false);
    await s.find('appointment-agenda-lanes-error').find('ion-button').trigger('click');
    await s.reopen();
    await s.result('appointment.agenda.lanes', LANES);
    expect(s.find('appointment-agenda-lanes-error').exists()).toBe(false);
    expect(s.wrapper.findComponent(DayGrid).props('lanes')).toEqual(LANES.rows);
  });

  it('the day grid shades the hours the business is closed, read from Schedules for that day', async () => {
    const s = await setup();
    s.toolbar().vm.$emit('update:view', 'staff');
    await s.reopen();
    const day = s.today();
    expect(s.params('schedule.hours.for_range')).toEqual([{ date_from: day, date_to: day }]);
    const hours = { date: day, source: 'weekly', rule_id: null, name: '', is_closed: true, intervals: [], spans: [] };
    await s.result('appointment.agenda.lanes', LANES);
    await s.result('schedule.hours.for_range', { timezone: 'Europe/Madrid', days: [hours] });
    expect(s.wrapper.findComponent(DayGrid).props('hours')).toEqual(hours);
  });

  it('a tapped slot opens «New appointment» there; «Repeating» shows the series', async () => {
    const s = await setup();
    s.toolbar().vm.$emit('update:view', 'staff');
    await settle();
    await s.result('appointment.agenda.lanes', LANES);
    s.wrapper.findComponent(DayGrid).vm.$emit('slot', { staffId: 's1', staffName: 'Ana López', time: '16:30' });
    await settle();
    const form = s.wrapper.findComponent(AppointmentFormModal);
    expect(form.props()).toMatchObject({ open: true, appointment: null, preset: { day: s.today(), time: '16:30', staffId: 's1', staffName: 'Ana López' } });
    s.toolbar().vm.$emit('update:view', 'series');
    await settle();
    expect(s.wrapper.findComponent(SeriesList).exists()).toBe(true);
  });

  it('a drag moves the appointment to the time and row it was dropped on', async () => {
    const s = await staffDayWithABlock();
    s.wrapper.findComponent(DayGrid).vm.$emit('move', { row: row('a1'), staffId: 's1', time: '11:00' });
    await settle();
    expect(s.sent().at(-1)).toMatchObject({
      path: '/api/appointment/appointments/reschedule',
      body: { id: 'a1', start: `${s.today()}T11:00`, staff_id: 's1', confirm_overlap: false },
    });
  });

  it.each([
    ['this', '/api/appointment/appointments/reschedule', (day: string) => ({ id: 'a1', start: `${day}T11:00`, staff_id: 's1', confirm_overlap: false })],
    ['following', '/api/appointment/recurring/update', (day: string) => ({ id: 'r1', from_date: day, time: '11:00' })],
  ])('a drag of a date of a series asks first: «%s»', async (answer, path, body) => {
    const s = await staffDayWithABlock();
    const day = s.today();
    const repeated = row('a1', { start: `${day}T10:00:00+02:00`, recurring_id: 'r1', occurrence_date: day });
    s.wrapper.findComponent(DayGrid).vm.$emit('move', { row: repeated, staffId: 's1', time: '11:00' });
    await settle();
    expect(s.sent().filter((call) => call.method === 'POST')).toEqual([]);
    expect(s.inDoc('appointment-move-scope')?.textContent).toContain('This appointment is part of a repeating series.');
    if (answer === 'following') s.answer(200, { recurring: {}, moved: 1, cancelled: 0, locked: 0, charged: 0, open_check: 0, started: 0, skipped: [], booked: 0, not_booked: [], next_from: null });
    (s.inDoc(`appointment-move-scope-${answer}`) as HTMLElement).click();
    await settle();
    expect(s.sent().filter((call) => call.method === 'POST')).toMatchObject([{ path, body: body(day) }]);
  });

  it('a stretch changes the length alone, keeping the time and the professional', async () => {
    const s = await staffDayWithABlock();
    s.wrapper.findComponent(DayGrid).vm.$emit('resize', { row: row('a1'), minutes: 60 });
    await settle();
    expect(s.sent().at(-1)).toMatchObject({ path: '/api/appointment/appointments/reschedule' });
    expect(s.sent().at(-1)?.body).toStrictEqual({ id: 'a1', duration_minutes: 60, confirm_overlap: false });
  });

  it.each([
    ['en', 'Keep it', 'Keep it'],
    ['es', 'No borrar', 'No cancelar'],
  ] as const)('in %s, leaving «Delete» without deleting says so, and leaving «Cancel» keeps its own words', async (locale, keep, notCancel) => {
    const s = await setup();
    await s.setLocale(locale);
    const ask = async (actionId: string) => {
      s.wrapper.findComponent(AppointmentList).vm.$emit('action', { actionId, row: row('a1') });
      await settle();
    };
    await ask('delete');
    expect(s.inDoc('appointment-delete-cancel')?.textContent?.trim()).toBe(keep);
    await ask('cancel');
    expect(s.inDoc('appointment-cancel-cancel')?.textContent?.trim()).toBe(notCancel);
  });

  it('an employee whose account has no staff record is told so', async () => {
    const s = await setup(EMPLOYEE);
    await s.result('appointment.agenda.lanes', { ...LANES, rows: [], own_staff_id: null, sees_everyone: false });
    expect(s.find('appointment-agenda-not-linked').text()).toBe(
      'Your account is not linked to any Staff record: there is no agenda of yours to show.',
    );
    expect(s.wrapper.findComponent(AppointmentList).props('canDelete')).toBe(false);
  });

  it('appointments left without a professional are pointed out', async () => {
    const s = await setup();
    await s.result('appointment.agenda.lanes', { ...LANES, unassigned: 2 });
    expect(s.find('appointment-agenda-unassigned').text()).toContain('2 appointments have no professional');
    await s.result('appointment.agenda.lanes', { ...LANES, unassigned: 1 });
    expect(s.find('appointment-agenda-unassigned').text()).toContain('1 appointment has no professional: assign it by editing it');
    // It speaks of the days on screen: the list of the bookings to confirm, of any day, does not carry it.
    s.toolbar().vm.$emit('update:onlyToConfirm', true);
    await settle();
    expect(s.find('appointment-agenda-unassigned').exists()).toBe(false);
    const es = await mountAppointment(AgendaPage, { path: '/appointment/agenda', locale: 'es' });
    await es.live();
    await es.result('appointment.agenda.lanes', { ...LANES, unassigned: 1 });
    expect(es.find('appointment-agenda-unassigned').text()).toContain('1 cita no tiene profesional: asígnala editándola');
    await es.result('appointment.agenda.lanes', { ...LANES, unassigned: 2 });
    expect(es.find('appointment-agenda-unassigned').text()).toContain('2 citas no tienen profesional: asígnalas editándolas');
  });

  it('the Settings tab is only for who may change them', async () => {
    const tabs = async (session: typeof OWNER) => tabsOf((await setup(session)).wrapper);
    expect(await tabs(OWNER)).toEqual([['agenda', 'Agenda'], ['settings', 'Settings']]);
    expect(await tabs(EMPLOYEE)).toEqual([['agenda', 'Agenda']]);
  });

  itPaintsTheTabsItsSessionOpens(() => setup(withFirstEntries(OWNER, 1)), [['agenda', 'Agenda']]);
});

describe('AgendaPage: the list fills the page', () => {
  it('the appointments list, the default view: AppPage `fill` and its DataTable `fill`, only stacks between them', async () => {
    const s = await setup();
    expect(s.wrapper.findComponent(AppointmentList).exists()).toBe(true);
    expect(listFillProblems(s.wrapper)).toEqual([]);
  });

  it('the series list fills the page the same way', async () => {
    const s = await setup();
    s.toolbar().vm.$emit('update:view', 'series');
    await settle();
    expect(s.wrapper.findComponent(SeriesList).exists()).toBe(true);
    expect(listFillProblems(s.wrapper)).toEqual([]);
  });
});
