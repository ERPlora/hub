// Staff → Time Off (WORKBOOK «Pantallas · Ausencias»; STAFF-F08, F17–F20, F24): the live
// `staff.time_off.list` — Member, Type, From, To (with the hours of a part day) and Status, never the
// reason —, «Search member…», sort by any column (newest first), filters (member, type, status, full
// day, dates), 50 a page. Row actions where they apply: «Approve» and «Reject» a pending request and
// «Cancel» (confirmed) a pending or approved one, for whoever manages time off; an employee cancels
// only their own pending request. «+» registers anyone's (managers) or asks for one's own (employee).
// Whoever has a linked record switches to «My time off» (`staff.time_off.mine`, with the reason).
import { ConfirmDialog, DataTable, EmptyState, StatusPill } from '@erplora/ui/components';
import { toastError } from '@erplora/ui/shell';
import { columnHeaders, openRow, rowCells } from '@erplora/ui/testing/data-table';
import { describe, expect, it } from 'vitest';
import type { Component } from 'vue';

import type { TimeOffDetailOut, TimeOffOut } from '../../../../frontend/generated/operation-types/staff';
import { EMPLOYEE, errorFrame, MANAGER, flush, type MountOptions, mountStaff, page, settle } from '../__tests__/mount-staff';
import { timeOff as off } from '../__tests__/rows';
import TimeOffDetailModal from '../components/TimeOffDetailModal.vue';
import TimeOffFormModal from '../components/TimeOffFormModal.vue';
import TimeOffPage from './TimeOffPage.vue';
import { listFillProblems } from '../../../../frontend/testing/list-fill';
import { rowButtonNames } from '../../../../base/frontend/__tests__/mount-base';
import { layOutPhone } from '../../../../frontend/testing/table-box';

const OP = 'staff.time_off.list';
const ROWS = [
  off('t1'),
  off('t2', { member_id: 'm2', member_name: 'Bea Ruiz', leave_type: 'personal', start_date: '2026-11-10', end_date: '2026-11-10', is_full_day: false, start_time: '09:00:00', end_time: '13:00:00', status: 'approved' }),
  off('t3', { status: 'rejected' }),
];
/** Three days, the same three hours of each. */
const SEVERAL = off('t4', { member_id: 'm2', member_name: 'Bea Ruiz', leave_type: 'personal', start_date: '2026-12-28', end_date: '2026-12-30', is_full_day: false, start_time: '11:00:00', end_time: '14:00:00' });
const MINE = { member: { id: 'm2', full_name: 'Bea Ruiz' } };

async function setup(options: MountOptions = {}) {
  const m = await mountStaff(TimeOffPage, { path: '/staff/time-off', ...options });
  await m.live();
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  const prop = <T = unknown>(name: string) => (table().props() as Record<string, unknown>)[name] as T;
  const rows = () => m.wrapper.findAll('[data-testid="staff-time-off-row"]');
  const cells = (i: number) => rowCells(m.wrapper, rows()[i].attributes('data-id') ?? '');
  type Action = { id: string; hidden?: (row: TimeOffOut) => boolean };
  /** The actions a row shows. */
  const shownActions = (row: TimeOffOut) => prop<Action[]>('actions').filter((a) => !a.hidden?.(row)).map((a) => a.id);
  async function action(id: string, actionId: string) {
    await m.find(`staff-time-off-row-${id}-${actionId}`).trigger('click');
    await settle();
  }
  return { ...m, table, prop, rows, cells, shownActions, action, list: () => m.params(OP), show: (data: unknown) => m.result(OP, data) };
}

describe('TimeOffPage: who it is for', () => {
  it('each row action tells a screen reader whose time off it is, its short words first', async () => {
    const s = await setup();
    await s.show(page(ROWS));
    expect(['t1', 't2'].map((id) => rowButtonNames(s.wrapper.element, `staff-time-off-row-${id}`))).toEqual([
      { approve: 'Approve: Ana López', reject: 'Reject: Ana López' },
      { cancel: 'Cancel: Bea Ruiz' },
    ]);
  });
});

describe('TimeOffPage: the live list', () => {
  it('follows the requests, newest first, 50 from the first', async () => {
    const s = await setup();
    expect(s.list()).toEqual([{ sort: '-start_date', limit: 50, offset: 0 }]);
    await s.show(page(ROWS));
    expect(s.table().props()).toMatchObject({ serverSide: true, searchable: true, testid: 'staff-time-off', total: 3, sort: 'start_date', sortDir: 'desc' });
    expect(s.prop('searchPlaceholder')).toBe('Search member…');
  });

  it('on a phone, whoever answers the requests sees who and its status; a request opens under its row', async () => {
    layOutPhone();
    const s = await setup();
    await s.show(page(ROWS));
    expect(columnHeaders(s.wrapper)).toEqual(['Member', 'Status']);
    expect(await openRow(s.wrapper, 't1')).toEqual({ Type: 'Vacation', From: '11/02/2026', To: '11/06/2026' });
  });

  it('paints Member, Type, From, To and Status; a part day with its hours; never the reason', async () => {
    const s = await setup();
    await s.show(page(ROWS));
    const painted = s.prop<Array<{ key: string; label: string; exportOnly?: boolean }>>('columns').filter((c) => !c.exportOnly);
    expect(painted.map((c) => [c.key, c.label])).toEqual([
      ['member_name', 'Member'],
      ['leave_type', 'Type'],
      ['start_date', 'From'],
      ['end_date', 'To'],
      ['status', 'Status'],
    ]);
    expect(s.cells(0).slice(0, 5)).toEqual(['Ana López', 'Vacation', '11/02/2026', '11/06/2026', 'Pending']);
    expect(s.cells(1).slice(0, 5)).toEqual(['Bea Ruiz', 'Personal', '11/10/2026 9:00 AM', '11/10/2026 1:00 PM', 'Approved']);
    expect(s.wrapper.findAllComponents(StatusPill).map((p) => p.props('tone'))).toEqual(['warning', 'success', 'danger']);
  });

  it('several days with hours: the days in From and To, and the hours of each day on a line of its own', async () => {
    const s = await setup({ locale: 'es' });
    await s.show(page([SEVERAL, ...ROWS]));
    expect(columnHeaders(s.wrapper)).toEqual(['Miembro', 'Tipo', 'Desde', 'Hasta', 'Estado']);
    expect(s.cells(0).slice(2, 4)).toEqual(['28/12/2026 11:00–14:00 cada día', '30/12/2026']);
    expect(s.cells(1).slice(2, 4)).toEqual(['02/11/2026', '06/11/2026']);
    expect(s.cells(2).slice(2, 4)).toEqual(['10/11/2026 9:00', '10/11/2026 13:00']);
    expect(s.wrapper.findAll('[data-testid="staff-time-off-daily-hours"]').map((line) => line.text())).toEqual(['11:00–14:00 cada día']);
  });

  it('on a phone, the hours of each day open under the row', async () => {
    layOutPhone();
    const s = await setup();
    await s.show(page([SEVERAL]));
    expect(await openRow(s.wrapper, 't4')).toEqual({ Type: 'Personal', From: '12/28/2026 11:00 AM–2:00 PM each day', To: '12/30/2026' });
  });

  it('an approval elsewhere repaints the row as it comes, without reloading', async () => {
    const s = await setup();
    await s.show(page(ROWS));
    await s.result(OP, page([{ ...ROWS[0], status: 'approved' }, ...ROWS.slice(1)]), {}, 2);
    expect(s.cells(0)[4]).toBe('Approved');
  });

  it('searches and sorts on the server; no request at all says «No time-off requests.»', async () => {
    const s = await setup();
    await s.show(page([]));
    expect(s.wrapper.findComponent(EmptyState).props('heading')).toBe('No time-off requests.');
    s.table().vm.$emit('sortChange', { sort: 'member_name', dir: 'asc' });
    s.table().vm.$emit('update:search', 'bea');
    await flush();
    expect(s.list()).toEqual([{ search: 'bea', sort: 'member_name', limit: 50, offset: 0 }]);
  });

  it('filters behind the table funnel: member (searched), type and status on their columns, then full day as a yes/no and dates', async () => {
    const s = await setup();
    await s.show(page(ROWS));
    expect(s.find('staff-time-off-filters-toggle').exists()).toBe(true);
    type Filter = { type: string; key?: string; keys?: string[]; options?: Array<{ value: string }>; load?: (query: string) => Promise<unknown> };
    const columns = s.prop<Array<{ key: string; label: string; filter?: Filter }>>('columns');
    expect(columns.filter((c) => c.filter).map((c) => [c.label, c.filter?.key ?? c.key, c.filter?.type])).toEqual([
      ['Member', 'member_id', 'lookup'],
      ['Type', 'leave_type', 'select'],
      ['Status', 'status', 'select'],
    ]);
    expect(columns.find((c) => c.key === 'status')?.filter?.options?.map((o) => o.value)).toEqual(['pending', 'approved', 'rejected', 'cancelled']);
    const fields = s.prop<Array<Filter & { key: string; label: string }>>('filterFields');
    expect(fields.map((f) => [f.key, f.label, f.type, f.keys])).toEqual([
      ['is_full_day', 'Full day', 'boolean', undefined],
      ['dates', 'Dates', 'daterange', ['date_from', 'date_to']],
    ]);
    s.table().vm.$emit('update:filters', { status: 'pending', is_full_day: 'true', date_from: '2026-11-01', member_id: 'm1' });
    await flush();
    expect(s.list()).toEqual([{ status: 'pending', is_full_day: true, date_from: '2026-11-01', member_id: 'm1', sort: '-start_date', limit: 50, offset: 0 }]);
    expect(s.find('staff-time-off-filters-count').text()).toBe('4');
  });

  it('«My time off» has no filters: no funnel, no filter on any column', async () => {
    const s = await setup();
    await s.result('staff.member.mine', MINE);
    s.find('staff-time-off-whose').element.dispatchEvent(new CustomEvent('ionChange', { detail: { value: 'mine' } }));
    await flush();
    expect(s.prop<Array<{ filter?: unknown }>>('columns').some((c) => c.filter)).toBe(false);
    expect(s.prop('filterFields')).toEqual([]);
    expect(s.find('staff-time-off-filters-toggle').exists()).toBe(false);
  });
});

describe('TimeOffPage: approve, reject and cancel (STAFF-F18, F19)', () => {
  it('a manager approves or rejects a pending request and cancels a pending or approved one', async () => {
    const s = await setup();
    await s.show(page(ROWS));
    expect(ROWS.map(s.shownActions)).toEqual([['approve', 'reject', 'cancel'], ['cancel'], []]);
  });

  it('«Approve» sends staff.time_off.approve; a refusal (an approved overlap) is said above the table', async () => {
    const s = await setup();
    await s.show(page(ROWS));
    s.answer(200, {});
    await s.action('t1', 'approve');
    expect(s.sent()).toEqual([{ method: 'POST', path: '/api/staff/time_off/approve', query: {}, body: { id: 't1' } }]);
    const message = 'That member already has approved time off on those dates.';
    s.answer(409, { error: { code: 'staff.overlapping_time_off', message } });
    await s.action('t1', 'reject');
    expect(s.sent().at(-1)?.path).toBe('/api/staff/time_off/reject');
    expect(toastError).toHaveBeenCalledWith(message);
    expect(s.wrapper.find('[data-testid="staff-time-off-error"]').exists()).toBe(false);
  });

  it('a refused «Cancel» is said in a toast, which leaves the table where it is', async () => {
    const s = await setup();
    await s.show(page(ROWS));
    s.answer(409, { error: { code: 'staff.time_off_ended', message: 'That time off has already ended.' } });
    await s.action('t2', 'cancel');
    s.wrapper.findComponent(ConfirmDialog).vm.$emit('confirm');
    await settle();
    expect(toastError).toHaveBeenCalledWith('That time off has already ended.');
    expect(s.wrapper.find('[data-testid="staff-time-off-error"]').exists()).toBe(false);
  });

  it('«Cancel» asks first, naming the person and the dates, and sends staff.time_off.cancel', async () => {
    const s = await setup();
    await s.show(page(ROWS));
    s.answer(200, {});
    await s.action('t2', 'cancel');
    const dialog = s.wrapper.findComponent(ConfirmDialog);
    expect([dialog.props('open'), dialog.props('title'), dialog.props('message'), dialog.props('confirmLabel'), dialog.props('cancelLabel')]).toEqual([
      true,
      'Cancel time off',
      'Cancel the time off of Bea Ruiz from 11/10/2026 to 11/10/2026? It cannot be undone.',
      'Cancel time off',
      'Keep it',
    ]);
    dialog.vm.$emit('confirm');
    await settle();
    expect(s.sent()).toEqual([{ method: 'POST', path: '/api/staff/time_off/cancel', query: {}, body: { id: 't2' } }]);
  });

  it('«Cancel» on several days with hours says the hours of each day too', async () => {
    const s = await setup({ locale: 'es' });
    await s.show(page([{ ...SEVERAL, status: 'approved' }]));
    await s.action('t4', 'cancel');
    expect(s.wrapper.findComponent(ConfirmDialog).props('message')).toBe(
      '¿Cancelar la ausencia de Bea Ruiz del 28/12/2026 al 30/12/2026, 11:00–14:00 cada día? No se puede deshacer.',
    );
  });

  it('an employee only cancels their own pending request', async () => {
    const s = await setup({ session: EMPLOYEE });
    await s.result('staff.member.mine', MINE);
    const own = off('t9', { member_id: 'm2', member_name: 'Bea Ruiz' });
    await s.show(page([...ROWS, own]));
    expect([...ROWS, own].map(s.shownActions)).toEqual([[], [], [], ['cancel']]);
  });
});

describe('TimeOffPage: «+» and «My time off» (STAFF-F08, F17, F24)', () => {
  it('«+» registers anyone’s for a manager, and asks for one’s own for an employee', async () => {
    const s = await setup();
    await s.show(page(ROWS));
    s.table().vm.$emit('add');
    await flush();
    expect([s.wrapper.findComponent(TimeOffFormModal).props('open'), s.wrapper.findComponent(TimeOffFormModal).props('mode')]).toEqual([true, 'create']);
    const e = await setup({ session: EMPLOYEE });
    await e.show(page(ROWS));
    expect(e.prop('addable')).toBe(true);
    e.table().vm.$emit('add');
    await flush();
    expect(e.wrapper.findComponent(TimeOffFormModal).props('mode')).toBe('request');
  });

  it('whoever has a linked record switches to «My time off», with its reason', async () => {
    const s = await setup({ session: EMPLOYEE });
    expect(s.find('staff-time-off-whose').exists()).toBe(false);
    await s.result('staff.member.mine', MINE);
    expect(s.find('staff-time-off-whose').exists()).toBe(true);
    s.find('staff-time-off-whose').element.dispatchEvent(new CustomEvent('ionChange', { detail: { value: 'mine' } }));
    await flush();
    await s.reopen();
    expect(s.params('staff.time_off.mine')).toEqual([{ limit: 50, offset: 0 }]);
    const mine: TimeOffDetailOut = { ...off('t9', { member_id: 'm2', member_name: 'Bea Ruiz' }), reason: 'Wedding', notes: '', approved_by_name: null, created_at: '' };
    await s.result('staff.time_off.mine', page([mine]));
    expect(s.prop<Array<{ key: string }>>('columns').map((c) => c.key)).toEqual(['member_name', 'leave_type', 'start_date', 'end_date', 'status', 'reason']);
    expect(s.cells(0)[5]).toBe('Wedding');
    expect(s.prop('searchable')).toBe(false);
  });

  it('«My time off» does not sort (the server gives it in its own order), drops the search, and says when it is empty', async () => {
    const s = await setup();
    await s.result('staff.member.mine', MINE);
    s.table().vm.$emit('update:search', 'zzz');
    await flush();
    s.find('staff-time-off-whose').element.dispatchEvent(new CustomEvent('ionChange', { detail: { value: 'mine' } }));
    await flush();
    await s.reopen();
    await s.result('staff.time_off.mine', page([]));
    expect(s.prop<Array<{ sortable?: boolean }>>('columns').some((c) => c.sortable)).toBe(false);
    expect([s.prop('sort'), s.prop('search')]).toEqual([undefined, '']);
    expect(s.wrapper.findComponent(EmptyState).props('heading')).toBe('No time-off requests.');
  });

  it('speaks Spanish', async () => {
    const s = await setup({ locale: 'es' });
    await s.show(page(ROWS));
    expect(s.cells(0).slice(1, 5)).toEqual(['Vacaciones', '02/11/2026', '06/11/2026', 'Pendiente']);
  });
});

describe('TimeOffPage: a request opens with its reason and notes (STAFF-F08, F18)', () => {
  const whose = (s: Awaited<ReturnType<typeof setup>>) => (s.find('staff-time-off-whose').element as HTMLElement & { value?: string }).value;
  const detail = (s: Awaited<ReturnType<typeof setup>>) => s.wrapper.findComponent(TimeOffDetailModal);
  const own: TimeOffDetailOut = { ...off('t9', { member_id: 'm2', member_name: 'Bea Ruiz' }), reason: 'Wedding', notes: 'Back on Monday', approved_by_name: null, created_at: '' };

  it('whoever sees only their own reasons opens Time Off on «My time off»; whoever sees everyone’s, on «All»', async () => {
    const e = await setup({ session: EMPLOYEE });
    await e.result('staff.member.mine', MINE);
    expect(whose(e)).toBe('mine');
    expect(e.prop<Array<{ key: string }>>('columns').map((c) => c.key)).toContain('reason');
    const o = await setup();
    await o.result('staff.member.mine', MINE);
    expect(whose(o)).toBe('all');
  });

  it('an employee opens her own request from «My time off», and no one else’s from «All»', async () => {
    const s = await setup({ session: EMPLOYEE });
    await s.result('staff.member.mine', MINE);
    await s.reopen();
    await s.result('staff.time_off.mine', page([own]));
    expect(s.prop('rowClickable')).toBe(true);
    s.table().vm.$emit('rowClick', own);
    await flush();
    expect([detail(s).props('open'), detail(s).props('timeOffId')]).toEqual([true, 't9']);
    detail(s).vm.$emit('update:open', false);
    await flush();
    expect(detail(s).props('open')).toBe(false);
    s.find('staff-time-off-whose').element.dispatchEvent(new CustomEvent('ionChange', { detail: { value: 'all' } }));
    await flush();
    expect(s.prop('rowClickable')).toBe(false);
    s.table().vm.$emit('rowClick', ROWS[0]);
    await flush();
    expect([detail(s).props('open'), detail(s).props('timeOffId')]).toEqual([false, 't9']);
  });

  it('whoever sees the detail of all time off opens any request from «All»', async () => {
    const s = await setup({ session: MANAGER });
    await s.show(page(ROWS));
    expect(s.prop('rowClickable')).toBe(true);
    s.table().vm.$emit('rowClick', ROWS[1]);
    await flush();
    expect(detail(s).props('timeOffId')).toBe('t2');
  });
});

describe('TimeOffPage: today’s time off (STAFF-F20)', () => {
  it('lists who is away today above the list, also for an employee', async () => {
    const s = await setup({ session: EMPLOYEE });
    expect(s.params('staff.time_off.today')).toEqual([{ limit: 100 }]);
    const card = s.find('staff-away-today');
    expect(card.exists()).toBe(true);
    expect(card.element.compareDocumentPosition(s.table().element) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('goes away with the list when the app is not active here', async () => {
    const s = await setup();
    s.net.lastStream().push(errorFrame(s.subId(OP), 'app_inactive'));
    await flush();
    expect(s.find('staff-away-today').exists()).toBe(false);
  });
});

describe('TimeOffPage: the list fills the page', () => {
  it('AppPage `fill` and its DataTable `fill`, only stacks between them: from the topbar to the tabbar', async () => {
    const s = await setup();
    expect(listFillProblems(s.wrapper)).toEqual([]);
  });
});
