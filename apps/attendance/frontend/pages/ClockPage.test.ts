// Time clock → Clock in (WORKBOOK «Pantallas · Fichar»; ATTENDANCE-F01, F02, F03): «Hello, <name>» and «It
// is <time>», the state of the day, the running time since the clock-in, the one button of the moment
// (Clock in, or Start/End break and Clock out), «Today» (Worked and Breaks, running) and «Recent days».
// Everything comes live (`attendance.record.current`, `attendance.settings.get`); a command answers with
// the server's time («Clocked in at 9:00 AM.») or the server's refusal, and the screen follows the stream.
// Whether this device is the counter POS or someone's own phone is the platform's (`base.device.current`,
// BASE-F62), followed live as the other two.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';

import DayFollower from '../../../../base/frontend/components/DayFollower.vue';

import {
  click,
  EMPLOYEE,
  errorFrame,
  flush,
  itPaintsTheTabsItsSessionOpens,
  mountAttendance,
} from '../__tests__/mount-attendance';
import type { CurrentOut, RecordOut, SettingsOut } from '../../../../frontend/generated/operation-types/attendance';
import ClockPage from './ClockPage.vue';

const geo = vi.hoisted(() => ({ getPosition: vi.fn() }));
const device = vi.hoisted(() => ({ mode: 'shared' as 'shared' | 'personal' }));

vi.mock('../lib/geo', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/geo')>()),
  getPosition: geo.getPosition,
}));

const NOW = '2026-10-06T08:30:00Z'; // 10:30 in Madrid

function day(over: Partial<RecordOut> = {}): RecordOut {
  return {
    id: 'r1',
    member_id: 'm1',
    member_name: 'Ana López',
    work_date: '2026-10-06',
    clock_in_at: '2026-10-06T07:00:00Z',
    clock_out_at: null,
    status: 'open',
    source: 'shared',
    in_distance_m: null,
    in_within_radius: null,
    out_distance_m: null,
    out_within_radius: null,
    location: '',
    note: '',
    break_count: 0,
    break_seconds: 0,
    worked_seconds: 5400,
    worked_time: '1:30',
    break_minutes: 0,
    break_started_at: null,
    correction_count: 0,
    as_of: NOW,
    ...over,
  };
}

function current(over: Partial<CurrentOut> = {}): CurrentOut {
  return {
    member: { id: 'm1', name: 'Ana López' },
    open: null,
    today: { date: '2026-10-06', worked_seconds: 0, break_seconds: 0, running: null },
    recent: [],
    as_of: NOW,
    ...over,
  };
}

const SETTINGS: SettingsOut = {
  require_location: false,
  geofence_radius_m: 100,
  workplace_lat: null,
  workplace_lng: null,
  auto_close_after_hours: 12,
  workplace_set: false,
  saved: false,
  updated_at: null,
};

function thisDevice(mode: 'shared' | 'personal', known = true) {
  return { known, mode, mode_set_by: known ? 'Eva Ruiz' : '', mode_set_at: known ? NOW : null };
}

const OPEN = current({
  open: day(),
  today: { date: '2026-10-06', worked_seconds: 5400, break_seconds: 0, running: 'work' },
  recent: [day(), day({ id: 'r0', work_date: '2026-10-05', clock_in_at: '2026-10-05T07:00:00Z', clock_out_at: '2026-10-05T15:00:00Z', status: 'closed', worked_seconds: 27000 })],
});

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
  vi.setSystemTime(new Date(NOW));
  device.mode = 'shared';
  geo.getPosition.mockReset();
});
afterEach(() => vi.useRealTimers());

async function setup(
  data: CurrentOut | null = current(),
  settings: SettingsOut = SETTINGS,
  locale: 'en' | 'es' = 'en',
  timezone = 'Europe/Madrid',
) {
  const m = await mountAttendance(ClockPage, { session: EMPLOYEE, locale, path: '/attendance/clock' });
  await m.live();
  await m.result('base.business.get', { timezone });
  if (data) {
    await m.result('attendance.record.current', data);
    await m.result('attendance.settings.get', settings);
    await m.result('base.device.current', thisDevice(device.mode));
  }
  const text = (id: string) => m.find(id).exists() ? m.find(id).text().replace(/\s+/g, ' ') : null;
  const has = (id: string) => m.find(id).exists();
  return { ...m, text, has };
}

describe('ClockPage (ATTENDANCE-F01, F02)', () => {
  it('says it is loading until the day arrives', async () => {
    const s = await setup(null);
    expect(s.text('attendance-clock-loading')).toContain('Loading…');
  });

  it('greets by the staff record’s name, tells the time and offers «Clock in»', async () => {
    const s = await setup();
    expect(s.text('attendance-clock-greeting')).toBe('Hello, Ana López');
    expect(s.text('attendance-clock-now')).toBe('It is 10:30 AM');
    expect(s.text('attendance-clock-status')).toBe('You are clocked out');
    expect(s.text('attendance-clock-in')).toContain('Clock in');
    expect([s.has('attendance-clock-out'), s.has('attendance-break-start'), s.has('attendance-clock-timer')]).toEqual([false, false, false]);
    expect(s.text('attendance-clock-empty')).toBe('No working days yet');
  });

  it('without a linked staff record it says so instead of a button', async () => {
    const s = await setup(current({ member: null }));
    expect(s.text('attendance-clock-unlinked')).toContain('Your user is not linked to any staff record');
    expect(s.has('attendance-clock-in')).toBe(false);
  });

  it('an open day: since when, the running time and today’s worked time tick by themselves', async () => {
    const s = await setup(OPEN);
    expect(s.text('attendance-clock-status')).toBe('Clocked in since 9:00 AM');
    expect(s.text('attendance-clock-timer')).toBe('1:30:00');
    expect(s.text('attendance-clock-today-worked')).toContain('1:30');
    vi.advanceTimersByTime(61_000);
    await flush();
    expect(s.text('attendance-clock-timer')).toBe('1:31:01');
    expect(s.text('attendance-clock-now')).toBe('It is 10:31 AM');
    expect(s.text('attendance-clock-today-worked')).toContain('1:31');
    expect([s.has('attendance-break-start'), s.has('attendance-clock-out'), s.has('attendance-clock-in')]).toEqual([true, true, false]);
  });

  it('lists the recent days with their times, worked time and status', async () => {
    const s = await setup(OPEN);
    const rows = s.wrapper.findAll('[data-testid="attendance-clock-recent-row"]').map((row) => row.text().replace(/\s+/g, ' '));
    expect(rows).toHaveLength(2);
    expect(rows[0]).toContain('9:00 AM – …');
    // A status reads the same here as in Records (its column and its filter).
    expect(rows[0]).toContain('Open');
    expect(rows[0]).not.toContain('In progress');
    expect(rows[1]).toContain('9:00 AM – 5:00 PM');
    expect(rows[1]).toContain('7:30');
    expect(rows[1]).toContain('Closed');
  });

  it('on a break: since when, «End break», and the breaks of today run', async () => {
    const s = await setup(
      current({
        open: day({ break_started_at: '2026-10-06T08:00:00Z', break_count: 1, break_seconds: 1800 }),
        today: { date: '2026-10-06', worked_seconds: 3600, break_seconds: 1800, running: 'break' },
      }),
    );
    expect(s.text('attendance-clock-status')).toBe('On break since 10:00 AM');
    expect(s.has('attendance-break-end')).toBe(true);
    vi.advanceTimersByTime(60_000);
    await flush();
    expect(s.text('attendance-clock-today-breaks')).toContain('0:31');
    expect(s.text('attendance-clock-today-worked')).toContain('1:00');
  });

  it('«Clock in» sends nothing the server does not need and answers with the server’s time', async () => {
    const s = await setup();
    s.answerBy({ '/api/attendance/clock_in': [200, day()] });
    await click(s.find('attendance-clock-in').element);
    await flush();
    // The device mode is the server's to know: never in the payload.
    expect(s.sent()).toEqual([{ method: 'POST', path: '/api/attendance/clock_in', query: {}, body: {} }]);
    expect(s.text('attendance-clock-message')).toBe('Clocked in at 9:00 AM.');
  });

  it('a refusal says the server’s words', async () => {
    const s = await setup();
    s.answerBy({
      '/api/attendance/clock_in': [409, { error: { code: 'attendance.already_clocked_in', message: 'You already have an open working day.' } }],
    });
    await click(s.find('attendance-clock-in').element);
    await flush();
    expect(s.text('attendance-clock-message')).toBe('You already have an open working day.');
    expect(s.find('attendance-clock-message').attributes('role')).toBe('alert');
  });

  it('starts and ends a break, and clocks out', async () => {
    const s = await setup(OPEN);
    s.answerBy({
      '/api/attendance/breaks/start': [200, day({ break_started_at: '2026-10-06T08:30:00Z' })],
      '/api/attendance/clock_out': [200, day({ clock_out_at: '2026-10-06T15:00:00Z', status: 'closed' })],
    });
    await click(s.find('attendance-break-start').element);
    await flush();
    expect(s.text('attendance-clock-message')).toBe('Break started at 10:30 AM.');
    await click(s.find('attendance-clock-out').element);
    await flush();
    expect(s.text('attendance-clock-message')).toBe('Clocked out at 5:00 PM.');
    expect(s.sent().map((c) => [c.path, c.body])).toEqual([
      ['/api/attendance/breaks/start', {}],
      ['/api/attendance/clock_out', {}],
    ]);
  });

  it('shows what the server answered at once, before the stream brings the new state (no double tap)', async () => {
    const s = await setup(
      current({
        open: day({ break_started_at: '2026-10-06T08:00:00Z', break_count: 1 }),
        today: { date: '2026-10-06', worked_seconds: 3600, break_seconds: 1800, running: 'break' },
      }),
    );
    s.answerBy({ '/api/attendance/breaks/end': [200, day({ break_started_at: null, break_count: 1, break_seconds: 1800 })] });
    await click(s.find('attendance-break-end').element);
    await flush();
    // The stream has not spoken yet: the answer of the command already rules the buttons.
    expect(s.text('attendance-clock-status')).toBe('Clocked in since 9:00 AM');
    expect([s.has('attendance-break-end'), s.has('attendance-break-start')]).toEqual([false, true]);
    // The stream's next result takes over again.
    await s.result('attendance.record.current', current(), {}, 2);
    expect(s.text('attendance-clock-status')).toBe('You are clocked out');
  });

  it('runs on the server’s clock, not the device’s', async () => {
    // The device is ten minutes behind the server.
    vi.setSystemTime(new Date('2026-10-06T08:20:00Z'));
    const s = await setup(OPEN);
    expect(s.text('attendance-clock-now')).toBe('It is 10:30 AM');
    expect(s.text('attendance-clock-timer')).toBe('1:30:00');
    expect(s.text('attendance-clock-today-worked')).toContain('1:30');
    vi.advanceTimersByTime(60_000);
    await flush();
    expect(s.text('attendance-clock-timer')).toBe('1:31:00');
  });

  it('a second tap while the first one is on its way sends nothing', async () => {
    const s = await setup();
    let answer!: (response: Response) => void;
    s.net.onApi(() => new Promise<Response>((resolve) => (answer = resolve)));
    const button = s.find('attendance-clock-in').element;
    await click(button);
    await click(button);
    await flush();
    expect(s.sent()).toHaveLength(1);
    // Vue sets `disabled` as the ion-button's property, not as an attribute.
    expect((s.find('attendance-clock-in').element as HTMLElement & { disabled?: boolean }).disabled).toBe(true);
    answer(Response.json(day()));
    await flush();
    expect(s.sent()).toHaveLength(1);
    expect(s.text('attendance-clock-message')).toBe('Clocked in at 9:00 AM.');
  });

  it('a stream failure takes the screen with «Retry»', async () => {
    const s = await setup(null);
    s.net.lastStream().push(errorFrame(s.subId('attendance.record.current'), 'boom'));
    await flush();
    expect(s.text('attendance-clock-error')).toContain('The time clock could not be loaded');
    expect(s.has('attendance-clock-retry')).toBe(true);
  });

  it('speaks Spanish', async () => {
    const s = await setup(OPEN, SETTINGS, 'es');
    expect(s.text('attendance-clock-greeting')).toBe('Hola, Ana López');
    expect(s.text('attendance-clock-status')).toBe('Dentro desde las 9:00');
    expect(s.text('attendance-clock-out')).toContain('Fichar salida');
    // «Abierta», as Records names it, never «En curso».
    const rows = s.wrapper.findAll('[data-testid="attendance-clock-recent-row"]').map((row) => row.text().replace(/\s+/g, ' '));
    expect(rows[0]).toContain('Abierta');
    expect(rows[0]).not.toContain('En curso');
  });
});

describe('ClockPage from a personal device when the business asks for the location (ATTENDANCE-F03)', () => {
  const REQUIRED: SettingsOut = { ...SETTINGS, require_location: true, workplace_lat: 40.4168, workplace_lng: -3.7038, workplace_set: true };

  it('reads the position and sends it; the Hub measures the distance', async () => {
    device.mode = 'personal';
    geo.getPosition.mockResolvedValue({ lat: 40.4173, lng: -3.7038, accuracy_m: 9.5 });
    const s = await setup(current(), REQUIRED);
    expect(s.text('attendance-clock-location-note')).toContain('Your location is checked');
    s.answerBy({ '/api/attendance/clock_in': [200, day({ source: 'personal', in_distance_m: 55.5, in_within_radius: true })] });
    await click(s.find('attendance-clock-in').element);
    await flush();
    expect(s.sent()[0].body).toEqual({ lat: 40.4173, lng: -3.7038, accuracy_m: 9.5 });
    expect(s.text('attendance-clock-distance')).toBe('You are 56 m from the workplace.');
  });

  it('a denied permission says so and sends nothing', async () => {
    device.mode = 'personal';
    const { GeoError } = await import('../lib/geo');
    geo.getPosition.mockRejectedValue(new GeoError('denied'));
    const s = await setup(current(), REQUIRED);
    await click(s.find('attendance-clock-in').element);
    await flush();
    expect(s.text('attendance-clock-message')).toContain('Location access is denied');
    expect(s.sent()).toEqual([]);
  });

  it('without the workplace set it says so before asking for the position', async () => {
    device.mode = 'personal';
    const s = await setup(current(), { ...REQUIRED, workplace_lat: null, workplace_lng: null, workplace_set: false });
    await click(s.find('attendance-clock-in').element);
    await flush();
    expect(s.text('attendance-clock-message')).toContain('The workplace location is not set yet');
    expect(geo.getPosition).not.toHaveBeenCalled();
    expect(s.sent()).toEqual([]);
  });

  it('clocking out never waits for a position that does not come', async () => {
    device.mode = 'personal';
    const { GeoError } = await import('../lib/geo');
    geo.getPosition.mockRejectedValue(new GeoError('timeout'));
    const s = await setup(OPEN, REQUIRED);
    s.answerBy({ '/api/attendance/clock_out': [200, day({ clock_out_at: '2026-10-06T15:00:00Z', status: 'closed' })] });
    await click(s.find('attendance-clock-out').element);
    await flush();
    expect(s.sent()).toEqual([{ method: 'POST', path: '/api/attendance/clock_out', query: {}, body: {} }]);
  });

  it('a clock-out without a position shows no distance, not the one of the clock-in', async () => {
    device.mode = 'personal';
    const { GeoError } = await import('../lib/geo');
    geo.getPosition.mockResolvedValueOnce({ lat: 40.4171, lng: -3.7038, accuracy_m: 9.5 }).mockRejectedValueOnce(new GeoError('denied'));
    const s = await setup(current(), REQUIRED);
    s.answerBy({
      '/api/attendance/clock_in': [200, day({ source: 'personal', in_distance_m: 32.8, in_within_radius: true })],
      '/api/attendance/clock_out': [200, day({ source: 'personal', in_distance_m: 32.8, clock_out_at: '2026-10-06T15:00:00Z', status: 'closed' })],
    });
    await click(s.find('attendance-clock-in').element);
    await flush();
    expect(s.text('attendance-clock-distance')).toBe('You are 33 m from the workplace.');
    await click(s.find('attendance-clock-out').element);
    await flush();
    expect(s.text('attendance-clock-message')).toBe('Clocked out at 5:00 PM.');
    expect(s.has('attendance-clock-distance')).toBe(false);
  });

  it('a clock-out with a position shows its own distance', async () => {
    device.mode = 'personal';
    geo.getPosition.mockResolvedValue({ lat: 40.4340, lng: -3.7038, accuracy_m: 9.5 });
    const s = await setup(OPEN, REQUIRED);
    s.answerBy({ '/api/attendance/clock_out': [200, day({ in_distance_m: 32.8, out_distance_m: 1911.2, clock_out_at: '2026-10-06T15:00:00Z', status: 'closed' })] });
    await click(s.find('attendance-clock-out').element);
    await flush();
    expect(s.text('attendance-clock-distance')).toBe('You are 1911 m from the workplace.');
  });

  it('follows the device: made personal while the page is open, it asks from the next clock-in', async () => {
    geo.getPosition.mockResolvedValue({ lat: 40.4173, lng: -3.7038, accuracy_m: 9.5 });
    const s = await setup(current(), REQUIRED);
    expect(s.params('base.device.current')).toEqual([{}]);
    expect(s.has('attendance-clock-location-note')).toBe(false);
    await s.result('base.device.current', thisDevice('personal'), {}, 2);
    expect(s.text('attendance-clock-location-note')).toContain('Your location is checked');
    s.answerBy({ '/api/attendance/clock_in': [200, day({ source: 'personal', in_distance_m: 55.5, in_within_radius: true })] });
    await click(s.find('attendance-clock-in').element);
    await flush();
    expect(s.sent()[0].body).toEqual({ lat: 40.4173, lng: -3.7038, accuracy_m: 9.5 });
  });

  it('a browser the Hub does not know yet clocks as the counter POS', async () => {
    const s = await setup(current(), REQUIRED);
    await s.result('base.device.current', thisDevice('shared', false), {}, 2);
    expect(s.has('attendance-clock-location-note')).toBe(false);
  });

  it('the counter POS is never asked, whatever the settings', async () => {
    const s = await setup(current(), REQUIRED);
    expect(s.has('attendance-clock-location-note')).toBe(false);
    s.answerBy({ '/api/attendance/clock_in': [200, day()] });
    await click(s.find('attendance-clock-in').element);
    await flush();
    expect(geo.getPosition).not.toHaveBeenCalled();
    expect(s.sent()[0].body).toEqual({});
  });
});

describe("ClockPage on the business's clock (hub#779)", () => {
  it('says the time, since when and each day on it', async () => {
    // 07:00 and 08:30 UTC are 08:00 and 09:30 in the Canaries in October (UTC+1), an hour less than in Madrid.
    const open = day({ clock_in_at: '2026-10-06T07:00:00Z' });
    const s = await setup(current({ open, recent: [open] }), SETTINGS, 'en', 'Atlantic/Canary');
    expect(s.text('attendance-clock-now')).toBe('It is 9:30 AM');
    expect(s.text('attendance-clock-status')).toBe('Clocked in since 8:00 AM');
    expect(s.wrapper.findAll('[data-testid="attendance-clock-recent-row"]')[0].text().replace(/\s+/g, ' ')).toContain('8:00 AM – …');
  });

  it('says since when a break started, when a day ended and what the server answered, on it', async () => {
    const onBreak = day({ break_started_at: '2026-10-06T08:00:00Z', break_count: 1, break_seconds: 1800 });
    const closed = day({ id: 'r0', work_date: '2026-10-05', clock_in_at: '2026-10-05T07:00:00Z', clock_out_at: '2026-10-05T15:00:00Z', status: 'closed' });
    const s = await setup(current({ open: onBreak, recent: [closed] }), SETTINGS, 'en', 'Atlantic/Canary');
    expect(s.text('attendance-clock-status')).toBe('On break since 9:00 AM');
    expect(s.find('attendance-clock-recent-row').text().replace(/\s+/g, ' ')).toContain('8:00 AM – 4:00 PM');
    const out = await setup(current(), SETTINGS, 'en', 'Atlantic/Canary');
    out.answerBy({ '/api/attendance/clock_in': [200, day()] });
    await click(out.find('attendance-clock-in').element);
    await flush();
    expect(out.text('attendance-clock-message')).toBe('Clocked in at 8:00 AM.');
  });
});

describe('ClockPage: its tab bar', () => {
  itPaintsTheTabsItsSessionOpens(() => setup(), [['clock', 'Clock in'], ['records', 'Records']]);
});

describe('ClockPage left open past midnight (ATTENDANCE-F01)', () => {
  // «Today» is the server's answer of the day it was asked: the Hub asks again when the business's day turns, beside
  // every screen, and a shift begun the day before counts whole on its own day.
  it('«Today» moves to the new day by itself and stops adding the evening’s hours', async () => {
    vi.setSystemTime(new Date('2026-10-06T21:59:30Z')); // 23:59:30 in Madrid
    const Screen = defineComponent({ setup: () => () => [h(ClockPage), h(DayFollower)] });
    const m = await mountAttendance(Screen, { session: EMPLOYEE, path: '/attendance/clock' });
    await m.live();
    await m.result('base.business.get', { timezone: 'Europe/Madrid' });
    const evening = day({ clock_in_at: '2026-10-06T17:49:30Z', as_of: '2026-10-06T21:59:30Z' });
    const today = (date: string, worked_seconds: number) => ({ date, worked_seconds, break_seconds: 0, running: 'work' as const });
    await m.result('attendance.record.current', current({ open: evening, today: today('2026-10-06', 15000), as_of: '2026-10-06T21:59:30Z' }));
    await m.result('attendance.settings.get', SETTINGS);
    await m.result('base.device.current', thisDevice('shared'));
    const worked = () => m.find('attendance-clock-today-worked').text();
    expect(worked()).toContain('4:10');
    const streams = m.net.streams.length;

    vi.advanceTimersByTime(60_000);
    await flush();
    expect(m.net.streams.length).toBe(streams + 1);
    await m.result('attendance.record.current', current({ open: evening, today: today('2026-10-07', 0), as_of: '2026-10-06T22:00:30Z' }));
    expect(worked()).toContain('0:00');
  });
});
