// «Repeating» (APPOINTMENT-F12 to F15): the series as a table — Customer, Service, Professional, Repeats
// («Every week · Monday · 11:00»), Starts, Ends («No end», «After {n} appointments» or the date) and an
// «Active» switch — with «Edit series», «Book appointments» and «Delete» (asked first) per row, and add.
// Booking runs turn after turn until the window is booked, then says what was booked and skipped.
import { ConfirmDialog, DataTable } from '@erplora/ui/components';
import { toast, toastError } from '@erplora/ui/shell';
import { columnHeaders, rowCells } from '@erplora/ui/testing/data-table';
import { describe, expect, it } from 'vitest';
import type { Component } from 'vue';

import type { MaterializeOut, RecurringOut } from '../../../../frontend/generated/operation-types/appointment';
import { ionChecked, mountAppointment, page, settle } from '../__tests__/mount-appointment';
import SeriesFormModal from './SeriesFormModal.vue';
import SeriesList from './SeriesList.vue';
import { layOutTables, PHONE_BOX_PX } from '../../../../frontend/testing/table-box';

const OP = 'appointment.recurring.list';
/** The table's box on a 390 px phone: the page's 16 px padding each side and the table's border. */
const series = (id: string, over: Partial<RecurringOut> = {}): RecurringOut => ({
  id,
  customer_id: 'c1',
  customer_name: 'Lucía Pérez',
  staff_id: 's1',
  staff_name: 'Ana López',
  services: [{ service_id: 'cut', name: 'Haircut' }],
  service_names: 'Haircut',
  frequency: 'weekly',
  day_of_week: 0,
  time: '11:00:00',
  duration_minutes: 30,
  start_date: '2026-10-19',
  end_date: null,
  max_occurrences: null,
  ends: 'No end',
  is_active: true,
  split_from_id: null,
  created_at: '2026-10-14T10:00:00+02:00',
  ...over,
});
const outcome = (over: Partial<MaterializeOut>): MaterializeOut => ({
  recurring: series('r1'),
  booked: 50,
  first_booked: null,
  last_booked: null,
  already_booked: 0,
  skipped: [],
  next_from: null,
  to: '2027-01-12',
  upcoming_date: null,
  ...over,
});

async function setup() {
  const m = await mountAppointment(SeriesList, { props: { canAdd: true, canChange: true, businessToday: '2026-10-14' } });
  await m.live();
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  const cells = (i: number) => rowCells(m.wrapper, m.wrapper.findAll('[data-testid="appointment-series-row"]')[i].attributes('data-id') ?? '');
  return { ...m, table, cells };
}

describe('SeriesList', () => {
  it('follows the series and paints their rule as the old table', async () => {
    const s = await setup();
    expect(s.params(OP)).toEqual([{ sort: 'customer_name', limit: 50, offset: 0 }]);
    await s.result(OP, page([series('r1'), series('r2', { frequency: 'monthly', day_of_week: null, max_occurrences: 6, ends: 'After 6 appointments', staff_id: null, staff_name: '' }), series('r3', { end_date: '2027-03-01', ends: 'Mar 1, 2027' })], 3, 50));
    expect(s.cells(0).slice(0, 6)).toEqual(['Lucía Pérez', 'Haircut', 'Ana López', 'Every week · Monday · 11:00 AM', 'Oct 19, 2026', 'No end']);
    expect(s.cells(1).slice(2, 6)).toEqual(['Nobody: edit it', 'Every month · 11:00 AM', 'Oct 19, 2026', 'After 6 appointments']);
    expect(s.cells(2)[5]).toBe('Mar 1, 2027');
  });

  it('the server searches, sorts and pages every series: by customer, professional or start, both ways', async () => {
    const s = await setup();
    await s.result(OP, page([series('r1')], 120, 50));
    const table = s.table();
    // DataTable is generic: its props are read as a plain record.
    const props = table.props() as Record<string, unknown>;
    expect([props.serverSide, props.total]).toEqual([true, 120]);
    const columns = props.columns as { key: string; sortable?: boolean }[];
    expect(columns.filter((c) => c.sortable).map((c) => c.key)).toEqual(['customer_name', 'staff_name', 'start_date']);
    table.vm.$emit('pageChange', 2);
    await settle();
    expect(s.params(OP).at(-1)).toEqual({ sort: 'customer_name', limit: 50, offset: 100 });
    table.vm.$emit('sortChange', { sort: 'start_date', dir: 'desc' });
    table.vm.$emit('update:search', ' lucía ');
    await settle();
    expect(s.params(OP).at(-1)).toEqual({ search: 'lucía', sort: '-start_date', limit: 50, offset: 0 });
  });

  it('a search that finds no series says so, not that there are none yet', async () => {
    const s = await setup();
    s.table().vm.$emit('update:search', 'nadie');
    await settle();
    await s.result(OP, page([], 0, 50), { search: 'nadie' });
    expect(s.wrapper.get('[data-testid="appointment-series-empty"]').text()).toContain('No repeating appointment matches your search.');
  });

  it('names a series by its customer and its rule: «Edit series: Lucía Pérez · Every week · Monday · 11:00 AM»', async () => {
    const s = await setup();
    await s.result(OP, page([series('r1')], 1, 100));
    const edit = s.wrapper.findAll('[data-testid="appointment-series-row"]')[0].find('ion-button');
    expect(edit.attributes('aria-label')).toBe('Edit series: Lucía Pérez · Every week · Monday · 11:00 AM');
  });

  it('with room beside the customer, how the series repeats comes first, then whether it is active', async () => {
    layOutTables(PHONE_BOX_PX + 100);
    const s = await setup();
    await s.result(OP, page([series('r1')], 1, 100));
    expect(columnHeaders(s.wrapper)).toEqual(['Customer', 'Repeats', 'Active']);
  });

  it('the Active switch pauses and reactivates a series', async () => {
    const s = await setup();
    await s.result(OP, page([series('r1')], 1, 100));
    s.answer(200, series('r1', { is_active: false }));
    await ionChecked(s.find('appointment-series-toggle-r1').element, false);
    expect(s.sent().map((call) => [call.path, call.body])).toEqual([['/api/appointment/recurring/deactivate', { id: 'r1' }]]);
  });

  it('«Book appointments» books turn after turn and says what was booked and skipped', async () => {
    const s = await setup();
    await s.result(OP, page([series('r1')], 1, 100));
    const answers = [
      outcome({ next_from: '2026-12-08', to: '2027-01-12' }),
      outcome({ booked: 4, skipped: [{ occurrence_date: '2026-12-08', code: 'outside_schedule', message: 'Closed.' }] }),
    ];
    s.net.onApi(() => Response.json(answers.shift(), { status: 200 }));
    s.table().vm.$emit('action', { actionId: 'materialize', row: series('r1') });
    await settle();
    await settle();
    expect(s.sent().map((call) => call.body)).toEqual([{ id: 'r1' }, { id: 'r1', from_date: '2026-12-08', to_date: '2027-01-12' }]);
    expect(toast).toHaveBeenLastCalledWith({
      id: 'appointment-series-outcome',
      message: '54 appointments booked · 1 could not be booked: Tuesday, December 8, 2026: Closed.',
      tone: 'warning',
      duration: 0,
    });
    expect(s.wrapper.find('[data-testid="appointment-series-outcome"]').exists()).toBe(false);
  });

  it('«Book appointments» with everything booked says so in a toast that leaves by itself; a refused switch says why in a toast', async () => {
    const s = await setup();
    await s.result(OP, page([series('r1')], 1, 100));
    s.answer(200, outcome({ booked: 3 }));
    s.table().vm.$emit('action', { actionId: 'materialize', row: series('r1') });
    await settle();
    expect(toast).toHaveBeenLastCalledWith({ id: 'appointment-series-outcome', message: '3 appointments booked', tone: 'success', duration: undefined });
    s.answer(409, { error: { code: 'appointment.recurring_not_found', message: 'That repeating appointment no longer exists.' } });
    await ionChecked(s.find('appointment-series-toggle-r1').element, false);
    await settle();
    expect(toastError).toHaveBeenCalledWith('That repeating appointment no longer exists.');
    expect(s.wrapper.find('[data-testid="appointment-series-error"]').exists()).toBe(false);
  });

  it('«Book appointments» of a paused series can be pressed: the server says it is paused (APPOINTMENT-F13)', async () => {
    const s = await setup();
    await s.result(OP, page([series('r1', { is_active: false })], 1, 100));
    const actions = (s.table().props() as Record<string, unknown>).actions as Array<{ id: string; disabled?: (row: RecurringOut) => boolean }>;
    expect(actions.filter((action) => action.disabled?.(series('r1', { is_active: false }))).map((action) => action.id)).toEqual([]);
  });

  it('a switch the server refuses goes back to what the series is', async () => {
    const s = await setup();
    await s.result(OP, page([series('r1')], 1, 100));
    s.answer(409, { error: { code: 'appointment.recurring_not_found', message: 'That repeating appointment no longer exists.' } });
    await ionChecked(s.find('appointment-series-toggle-r1').element, false);
    await settle();
    expect((s.find('appointment-series-toggle-r1').element as HTMLElement & { checked?: boolean }).checked).toBe(true);
  });

  it('«Book appointments» the server refuses says why in a toast', async () => {
    const s = await setup();
    await s.result(OP, page([series('r1')], 1, 100));
    s.answer(409, { error: { code: 'appointment.recurring_inactive', message: 'This repeating appointment is paused.' } });
    s.table().vm.$emit('action', { actionId: 'materialize', row: series('r1') });
    await settle();
    expect(toastError).toHaveBeenCalledWith('This repeating appointment is paused.');
    expect(toast).not.toHaveBeenCalled();
  });

  // APPOINTMENT-F14: saving an edit says to whom the appointments go, only what
  // happened, and each one that kept its time with its date as the reader reads dates.
  it('after «Edit series» says who the appointments go to and what kept its time', async () => {
    const s = await setup();
    await s.result(OP, page([series('r1')], 1, 100));
    s.wrapper.findComponent(SeriesFormModal).vm.$emit(
      'updated',
      {
        recurring: series('r1', { staff_name: 'Bea Ruiz' }),
        moved: 3,
        cancelled: 0,
        locked: 0,
        charged: 0,
        open_check: 0,
        started: 0,
        skipped: [{ occurrence_date: '2026-09-26', code: 'blocked', message: 'Blocked.' }],
        booked: 0,
        not_booked: [],
        next_from: null,
      },
      { id: 'r1', from_date: '2026-09-21', staff_id: 'm2' },
    );
    await settle();
    expect(toast).toHaveBeenLastCalledWith({
      id: 'appointment-series-outcome',
      message: '3 appointments now with Bea Ruiz · 1 could not be moved and keeps its time: Saturday, September 26, 2026: Blocked.',
      tone: 'warning',
      duration: 0,
    });
  });

  it('«Delete» asks first, «Edit series» and add open the panel', async () => {
    const s = await setup();
    await s.result(OP, page([series('r1')], 1, 100));
    s.table().vm.$emit('action', { actionId: 'delete', row: series('r1') });
    await settle();
    const dialog = s.wrapper.findComponent(ConfirmDialog);
    expect([dialog.props('open'), dialog.props('title')]).toEqual([true, 'Delete Lucía Pérez’s repeating appointments?'.replace('’', "'")]);
    s.answer(200, { id: 'r1' });
    dialog.vm.$emit('confirm');
    await settle();
    expect(s.sent().at(-1)).toMatchObject({ path: '/api/appointment/recurring/delete', body: { id: 'r1' } });
    s.table().vm.$emit('action', { actionId: 'edit', row: series('r1') });
    await settle();
    expect(s.wrapper.findComponent(SeriesFormModal).props()).toMatchObject({ open: true, series: series('r1') });
    s.table().vm.$emit('add');
    await settle();
    expect(s.wrapper.findComponent(SeriesFormModal).props()).toMatchObject({ open: true, series: null });
  });

  it.each([
    ['en', 'Keep it'],
    ['es', 'No borrar'],
  ] as const)('in %s, leaving «Delete» without deleting the series says so', async (locale, keep) => {
    const s = await setup();
    await s.setLocale(locale);
    await s.result(OP, page([series('r1')], 1, 100));
    s.table().vm.$emit('action', { actionId: 'delete', row: series('r1') });
    await settle();
    expect(s.inDoc('appointment-series-delete-cancel')?.textContent?.trim()).toBe(keep);
  });
});
