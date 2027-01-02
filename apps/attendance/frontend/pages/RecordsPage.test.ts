// Time clock → Records (WORKBOOK «Pantallas · Registros»; ATTENDANCE-F06, F07, F08, F09, F10, F11), the old
// `erp-attendance-records`: the working days of the chosen month in a server-side DataTable — Date,
// Person, Clock-in, Clock-out, Breaks (min), Worked, Status and Location —, with «Correct» and «History»
// on each row and the table's «Download». An employee sees only their own (no Person, no Correct); a manager
// sees the team, filters by Person (with a search), Month and Status, and «Clocked in now» on top.
import { DataTable } from '@erplora/ui/components';
import { toastSuccess } from '@erplora/ui/shell';
import { columnHeaders, openRow, rowCells } from '@erplora/ui/testing/data-table';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { BYE, EMPLOYEE, flush, type MountOptions, mountAttendance, page, settle } from '../__tests__/mount-attendance';
import CorrectionModal from '../components/CorrectionModal.vue';
import HistoryModal from '../components/HistoryModal.vue';
import PresenceCard from '../components/PresenceCard.vue';
import type { RecordOut } from '../../../../frontend/generated/operation-types/attendance';
import RecordsPage from './RecordsPage.vue';
import { listFillProblems } from '../../../../frontend/testing/list-fill';
import { rowButtonNames } from '../../../../base/frontend/__tests__/mount-base';
import { layOutPhone } from '../../../../frontend/testing/table-box';

const OP = 'attendance.record.list';
const NOW = '2026-10-06T08:30:00Z';
const OCTOBER = { date_from: '2026-10-01', date_to: '2026-10-31' };

const record = (id: string, over: Partial<RecordOut> = {}): RecordOut => ({
  id,
  member_id: 'm1',
  member_name: 'Ana López',
  work_date: '2026-10-05',
  clock_in_at: '2026-10-05T07:02:41Z',
  clock_out_at: '2026-10-05T15:05:03Z',
  status: 'closed',
  source: 'shared',
  in_distance_m: null,
  in_within_radius: null,
  out_distance_m: null,
  out_within_radius: null,
  location: '',
  note: '',
  break_count: 1,
  break_seconds: 1800,
  worked_seconds: 27142,
  worked_time: '7:32',
  break_minutes: 30,
  break_started_at: null,
  correction_count: 0,
  as_of: NOW,
  ...over,
});

const ROWS = [
  record('r2', {
    member_name: 'Bea Ruiz',
    work_date: '2026-10-06',
    clock_in_at: '2026-10-06T07:00:00Z',
    clock_out_at: null,
    status: 'open',
    break_seconds: 0,
    worked_seconds: 5400,
    in_within_radius: true,
  }),
  record('r1', { in_within_radius: true, out_within_radius: false }),
];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
  vi.setSystemTime(new Date(NOW));
});
afterEach(() => vi.useRealTimers());

async function setup(options: MountOptions = {}, timezone = 'Europe/Madrid') {
  const m = await mountAttendance(RecordsPage, { path: '/attendance/records', ...options });
  await m.live();
  await m.result('base.business.get', { timezone });
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  const prop = <T = unknown>(name: string) => (table().props() as Record<string, unknown>)[name] as T;
  const rows = () => m.wrapper.findAll('[data-testid="attendance-records-row"]');
  const cells = (i: number) => rowCells(m.wrapper, rows()[i].attributes('data-id') ?? '');
  return { ...m, table, prop, rows, cells, list: () => m.params(OP), show: (data: unknown) => m.result(OP, data) };
}

describe("RecordsPage on the business's clock (hub#779)", () => {
  it('paints each hour on it', async () => {
    const s = await setup({}, 'Atlantic/Canary');
    await s.show(page(ROWS));
    // 07:00 UTC of the open day, and 07:02 and 15:05 of the closed one, in the Canaries in October (UTC+1), an hour
    // less than in Madrid.
    expect(s.cells(0).slice(2, 4)).toEqual(['8:00 AM', '—']);
    expect(s.cells(1).slice(2, 4)).toEqual(['8:02 AM', '4:05 PM']);
  });

  it.each(['en', 'es'] as const)('writes each hour in %s as the «Correct» dialog shows it (hub#3048)', async (locale) => {
    const s = await setup({ locale, session: { ...EMPLOYEE, language: locale, permissions: ['attendance.clock', 'attendance.view_all', 'attendance.correct'] } });
    await s.show(page([ROWS[1]]));
    const [clockIn, clockOut] = s.cells(0).slice(2, 4);
    s.table().vm.$emit('action', { actionId: 'correct', row: ROWS[1] });
    await settle();
    const shown = (name: string) => String((s.inDoc(`attendance-correct-${name}-time`) as HTMLElement & { value?: unknown }).value).replace(/\s+/g, ' ');
    expect([clockIn, clockOut]).toEqual([shown('clock_in'), shown('clock_out')]);
  });

  it('starts on the month of the business, once it says its zone', async () => {
    // 02:00 UTC on 1 November is still October in New York, November in UTC and in Madrid.
    vi.setSystemTime(new Date('2026-11-01T02:00:00Z'));
    const s = await setup({}, 'America/New_York');
    await s.reopen();
    expect(s.list()).toEqual([{ ...OCTOBER, sort: '-clock_in_at', limit: 50, offset: 0 }]);
    vi.setSystemTime(new Date(NOW));
  });

  it('left open past the last midnight of the month, it moves to the new month by itself', async () => {
    vi.setSystemTime(new Date('2026-10-31T22:59:30Z')); // 23:59:30 in Madrid
    const s = await setup();
    expect(s.list()[0]).toMatchObject(OCTOBER);
    vi.advanceTimersByTime(60_000);
    await flush();
    await s.reopen();
    expect(s.list()[0]).toMatchObject({ date_from: '2026-11-01', date_to: '2026-11-30' });
    expect(s.find('attendance-records-month').findAll('ion-select-option')[0].text()).toBe('November 2026');
  });

  it('a month the person chose stays when the zone answers again', async () => {
    const s = await setup({}, 'Atlantic/Canary');
    const month = s.find('attendance-records-month');
    month.element.dispatchEvent(new CustomEvent('ionChange', { detail: { value: '2026-09' } }));
    await flush();
    await s.result('base.business.get', { timezone: 'Asia/Tokyo' }, {}, 2);
    expect(s.list()).toEqual([{ date_from: '2026-09-01', date_to: '2026-09-30', sort: '-clock_in_at', limit: 50, offset: 0 }]);
  });
});

describe('RecordsPage for a manager (ATTENDANCE-F07)', () => {
  it('follows the team’s days of this month, newest first, 50 from the first', async () => {
    const s = await setup();
    expect(s.list()).toEqual([{ ...OCTOBER, sort: '-clock_in_at', limit: 50, offset: 0 }]);
    await s.show(page(ROWS));
    expect(s.table().props()).toMatchObject({ serverSide: true, searchable: true, testid: 'attendance-records', total: 2 });
    expect(s.prop('searchPlaceholder')).toBe('Search person…');
    expect(s.wrapper.findComponent(PresenceCard).exists()).toBe(true);
  });

  it('paints Date, Person, Clock-in, Clock-out, Breaks, Worked, Status and Location', async () => {
    const s = await setup();
    await s.show(page(ROWS));
    expect(s.prop<Array<{ key: string; label: string }>>('columns').map((c) => [c.key, c.label])).toEqual([
      ['work_date', 'Date'],
      ['member_name', 'Person'],
      ['clock_in_at', 'Clock-in'],
      ['clock_out_at', 'Clock-out'],
      ['break_minutes', 'Breaks (min)'],
      ['worked', 'Worked'],
      ['status', 'Status'],
      ['location', 'Location'],
    ]);
    const closed = s.cells(1);
    expect(closed.slice(0, 7), 'the day and the person, each once').toEqual(['Mon, Oct 5', 'Ana López', '9:02 AM', '5:05 PM', '30', '7:32', 'Closed']);
    expect(s.rows()[1].find('[data-testid="attendance-records-location-in"]').attributes('aria-label')).toBe(
      'Clock-in inside the workplace radius',
    );
    expect(s.rows()[1].find('[data-testid="attendance-records-location-out"]').attributes('aria-label')).toBe(
      'Clock-out outside the workplace radius',
    );
    const open = s.cells(0);
    expect(open[3]).toBe('—');
    expect(open[5]).toContain('1:30');
    expect(open[5]).toContain('In progress');
    expect(open[6]).toBe('Open');
  });

  it('a manager sorts the days by person on the server', async () => {
    const s = await setup();
    await s.show(page(ROWS));
    const person = s.wrapper.findAll('thead th').find((th) => th.text() === 'Person');
    await person!.find('button.data-table__sort').trigger('click');
    await flush();
    expect(s.list().at(-1)).toMatchObject({ sort: 'member_name' });
  });

  it('each row button names the day and the person it is for', async () => {
    const s = await setup();
    await s.show(page(ROWS));
    expect(rowButtonNames(s.wrapper.element, 'attendance-records-row-r1')).toEqual({
      correct: 'Correct: Mon, Oct 5 · Ana López',
      history: 'History: Mon, Oct 5 · Ana López',
    });
  });

  it.each([390, 375, 360])('on a phone %i px wide, the day and the person; the rest waits under the row', async (windowPx) => {
    layOutPhone(windowPx);
    const s = await setup();
    await s.show(page(ROWS));
    expect(columnHeaders(s.wrapper)).toEqual(['Date', 'Person']);
    expect(await openRow(s.wrapper, 'r1')).toMatchObject({ 'Clock-in': '9:02 AM', 'Clock-out': '5:05 PM', Worked: '7:32', Status: 'Closed' });
  });

  /** The open day's worked time a minute after the list shows. */
  async function workedTimeAMinuteLater(): Promise<string> {
    const s = await setup();
    await s.show(page(ROWS));
    vi.advanceTimersByTime(60_000);
    await flush();
    return s.cells(0)[5];
  }

  it('the worked time of an open day runs on by the minute', async () => {
    expect(await workedTimeAMinuteLater()).toContain('1:31');
  });

  it('runs on the server’s clock, not the device’s', async () => {
    vi.setSystemTime(new Date('2026-10-06T08:20:00Z')); // ten minutes behind the server
    expect(await workedTimeAMinuteLater()).toContain('1:31');
  });

  it('filters by month, status, person and search', async () => {
    const s = await setup();
    const month = s.find('attendance-records-month');
    month.element.dispatchEvent(new CustomEvent('ionChange', { detail: { value: '2026-09' } }));
    await flush();
    expect(s.list()).toEqual([{ date_from: '2026-09-01', date_to: '2026-09-30', sort: '-clock_in_at', limit: 50, offset: 0 }]);
    s.table().vm.$emit('filtersChange', { status: 'needs_review' });
    await flush();
    expect(s.list()[0]).toMatchObject({ status: 'needs_review' });
    s.wrapper.findComponent({ name: 'Combo' }).vm.$emit('update:modelValue', { id: 'm7', label: 'Carlos Gil' });
    await flush();
    expect(s.list()[0]).toMatchObject({ member_id: 'm7', status: 'needs_review' });
    s.table().vm.$emit('update:search', 'bea');
    await flush();
    expect(s.list()[0]).toMatchObject({ search: 'bea', offset: 0 });
  });

  it('offers the four years the law keeps in «Month»', async () => {
    const s = await setup();
    const options = s.find('attendance-records-month').findAll('ion-select-option');
    expect(options).toHaveLength(49);
    expect(options[0].text()).toBe('October 2026');
  });

  it('«Correct» and «History» open their dialogs on the row', async () => {
    const s = await setup();
    s.answerBy({ '/api/attendance/corrections': [200, page([])] });
    await s.show(page(ROWS));
    expect(s.prop<Array<{ id: string }>>('actions').map((a) => a.id)).toEqual(['correct', 'history']);
    s.table().vm.$emit('action', { actionId: 'correct', row: ROWS[1] });
    await flush();
    expect(s.wrapper.findComponent(CorrectionModal).props()).toMatchObject({ open: true, record: ROWS[1], team: true });
    s.table().vm.$emit('action', { actionId: 'history', row: ROWS[0] });
    await flush();
    expect(s.wrapper.findComponent(HistoryModal).props()).toMatchObject({ open: true, record: ROWS[0] });
  });

  it('a correction says so in a toast, which leaves the list where it is', async () => {
    const s = await setup();
    s.wrapper.findComponent(CorrectionModal).vm.$emit('corrected', ROWS[1]);
    await flush();
    expect(toastSuccess).toHaveBeenCalledOnce();
    expect(toastSuccess).toHaveBeenCalledWith('Working day corrected.');
    expect(s.find('attendance-records-corrected').exists()).toBe(false);
  });

  it('a month without days says so', async () => {
    const s = await setup();
    await s.show(page([]));
    expect(s.find('attendance-records-empty').text()).toContain('No working days this month.');
  });
});

describe('RecordsPage for an employee (ATTENDANCE-F06)', () => {
  it('shows their own days: no Person, no search, no «Clocked in now», no «Correct»', async () => {
    const s = await setup({ session: EMPLOYEE });
    expect(s.list()).toEqual([{ ...OCTOBER, sort: '-clock_in_at', limit: 50, offset: 0 }]);
    await s.show(page([ROWS[1]]));
    expect(s.prop<Array<{ key: string }>>('columns').map((c) => c.key)).not.toContain('member_name');
    expect(s.prop('searchable')).toBe(false);
    expect(s.wrapper.findComponent(PresenceCard).exists()).toBe(false);
    expect(s.find('attendance-records-person').exists()).toBe(false);
    expect(s.prop<Array<{ id: string }>>('actions').map((a) => a.id)).toEqual(['history']);
  });

  /** An employee's October shown with `rows`; then the connection drops and they choose September, not read yet. */
  async function offlineToSeptember(rows: RecordOut[]) {
    const s = await setup({ session: EMPLOYEE });
    await s.show(page(rows));
    expect(s.rows()).toHaveLength(rows.length);
    s.net.lastStream().push(BYE);
    await flush();
    s.find('attendance-records-month').element.dispatchEvent(new CustomEvent('ionChange', { detail: { value: '2026-09' } }));
    await flush();
    return s;
  }

  it('without the connection, a month not read yet says its days load, never that it has none (hub#5426)', async () => {
    const s = await offlineToSeptember([]);
    expect(s.find('attendance-records-reconnecting').exists()).toBe(true);
    expect(s.find('attendance-records-loading').text()).toContain('Loading working days…');
    expect(s.find('attendance-records-empty').exists()).toBe(false);

    await s.clock.advance(3000);
    await s.result(OP, page([ROWS[1]]), { date_from: '2026-09-01' });
    expect(s.rows()).toHaveLength(1);
  });

  it('without the connection, a month not read yet never shows the days of the month before as its own (hub#5426)', async () => {
    const s = await offlineToSeptember([ROWS[1]]);
    expect(s.rows()).toHaveLength(0);
    expect(s.find('attendance-records-loading').exists()).toBe(true);
  });

  it.each([390, 375, 360])('on a phone %i px wide, the day and its status; the rest waits under the row', async (windowPx) => {
    layOutPhone(windowPx);
    const s = await setup({ session: EMPLOYEE });
    await s.show(page([ROWS[1]]));
    expect(columnHeaders(s.wrapper)).toEqual(['Date', 'Status']);
    expect(s.cells(0)).toEqual(['Mon, Oct 5', 'Closed']);
  });

  it('speaks Spanish', async () => {
    const s = await setup({ session: { ...EMPLOYEE, language: 'es' }, locale: 'es' });
    await s.show(page([ROWS[1]]));
    expect(s.cells(0).slice(0, 6)).toEqual(['lun, 5 oct', '9:02', '17:05', '30', '7:32', 'Cerrada']);
  });
});

describe('RecordsPage: the list fills the page', () => {
  it('AppPage `fill` and its DataTable `fill`, only stacks between them: from the topbar to the tabbar', async () => {
    const s = await setup();
    expect(listFillProblems(s.wrapper)).toEqual([]);
  });
});
