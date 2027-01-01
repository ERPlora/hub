// The agenda's «List» (WORKBOOK «Agenda»): Time, No., Customer, Service, Professional and Status, «Search
// no., customer or service…», and per row Charge, Edit, Confirm, Start, Complete, No-show, Cancel, History
// and Delete — the one that does not apply greyed out, never hidden; Delete only for who may delete.
import { DataTable } from '@erplora/ui/components';
import { columnHeaders, openRow, resize, rowCells } from '@erplora/ui/testing/data-table';
import { describe, expect, it } from 'vitest';
import type { Component } from 'vue';

import type { AppointmentRow } from '../../../../frontend/generated/operation-types/appointment';
import { appointmentRow } from '../__tests__/rows';
import { ionValue, mountAppointment } from '../__tests__/mount-appointment';
import AppointmentList from './AppointmentList.vue';
import { layOutPhone, PHONE_BOX_PX } from '../../../../frontend/testing/table-box';

const row = (id: string, over: Partial<AppointmentRow> = {}): AppointmentRow =>
  appointmentRow({ id, number: `APT-20261019-000${id}`, service_names: 'Haircut, Colour', total: 6500, ...over });

async function setup(props: Record<string, unknown> = {}) {
  const rows = [row('1'), row('2', { status: 'cancelled', customer_name: '', staff_id: null, staff_name: '' }), row('3', { status: 'completed', sale_id: 's9' })];
  const m = await mountAppointment(AppointmentList, { props: { rows, canAdd: true, canDelete: true, ...props } });
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  const prop = <T = unknown>(name: string) => (table().props() as Record<string, unknown>)[name] as T;
  const actions = () => prop<Array<{ id: string; disabled?: (r: AppointmentRow) => boolean }>>('actions');
  const enabled = (item: AppointmentRow) => actions().filter((a) => !a.disabled?.(item)).map((a) => a.id);
  const cells = (i: number) => rowCells(m.wrapper, rows[i].id);
  return { ...m, table, prop, actions, enabled, cells, rows };
}

describe('AppointmentList', () => {
  it('paints the old columns, an erased customer and an unassigned row', async () => {
    const s = await setup();
    expect(s.cells(0).slice(0, 6)).toEqual(['10:00 AM', 'APT-20261019-0001', 'Lucía Pérez', 'Haircut, Colour', 'Ana López', 'Confirmed']);
    expect(s.cells(1).slice(2, 5)).toEqual(['Deleted customer', 'Haircut, Colour', 'Unassigned']);
    expect(s.cells(2)[5]).toContain('Charged');
    expect(s.prop('searchKeys')).toEqual(['number', 'customer_name', 'service_names', 'staff_name']);
    expect(s.prop('searchPlaceholder')).toBe('Search customer, service…');
  });

  // The bookings to confirm span months (hub#2640): a weekday and its number alone would not say which day.
  it('the time says its weekday in a week, and its whole date in a list of any day', async () => {
    expect((await setup({ withDay: true })).cells(0)[0]).toBe('19 Mon · 10:00 AM');
    expect((await setup({ withDate: true })).cells(0)[0]).toBe('Oct 19, 2026 · 10:00 AM');
  });

  it('names an appointment by its time and its customer: «Charge: 10:00 AM · Lucía Pérez»', async () => {
    const s = await setup();
    const charge = s.wrapper.findAll('[data-testid="appointment-list-row"]')[0].find('ion-button');
    expect(charge.attributes('aria-label')).toBe('Charge: 10:00 AM · Lucía Pérez');
  });

  it.each([375, 360])('on a phone %i px wide keeps the time and the customer', async (windowPx) => {
    layOutPhone(windowPx);
    expect(columnHeaders((await setup()).wrapper)).toEqual(['Time', 'Customer']);
  });

  // hub#5465: with its day or its whole date the time took the customer's room, and the customer waited under the row.
  it.each([
    [375, 'withDay'],
    [360, 'withDay'],
    [375, 'withDate'],
    [360, 'withDate'],
  ])('on a phone %i px wide, a time %s keeps the customer beside it', async (windowPx, span) => {
    layOutPhone(windowPx);
    expect(columnHeaders((await setup({ [span]: true })).wrapper)).toEqual(['Time', 'Customer']);
  });

  it('on a phone a week\'s row shows «Charge» and «⋮» alone, as a day\'s does: «Edit» waits in the menu', async () => {
    layOutPhone(375);
    const buttons = (s: Awaited<ReturnType<typeof setup>>) =>
      s.wrapper.findAll('[data-testid="appointment-list-row"]')[0].findAll('.data-table__actions ion-button').map((b) => b.attributes('data-testid'));
    const ROW_ONE = ['appointment-list-row-1-charge', 'appointment-list-row-1-menu'];
    expect(buttons(await setup())).toEqual(ROW_ONE);
    expect(buttons(await setup({ withDay: true }))).toEqual(ROW_ONE);
  });

  it('on a phone keeps the time and the customer; the rest waits under the row, and a wider box adds the status', async () => {
    layOutPhone();
    const s = await setup();
    expect(columnHeaders(s.wrapper)).toEqual(['Time', 'Customer']);
    expect(Object.keys(await openRow(s.wrapper, '1'))).toEqual(['No.', 'Service', 'Professional', 'Status']);
    await resize(PHONE_BOX_PX + 150);
    const roomier = await setup();
    expect(columnHeaders(roomier.wrapper), 'one column more: the status').toEqual(['Time', 'Customer', 'Status']);
  });

  it('greys out what a row does not allow, and Delete only exists for who may delete', async () => {
    const s = await setup();
    expect(s.actions().map((a) => a.id)).toEqual(['charge', 'edit', 'confirm', 'start', 'complete', 'no_show', 'cancel', 'history', 'delete']);
    expect(s.enabled(s.rows[0])).toEqual(['charge', 'edit', 'start', 'complete', 'no_show', 'cancel', 'history', 'delete']);
    expect(s.enabled(s.rows[2])).toEqual(['history']);
    const employee = await setup({ canDelete: false });
    expect(employee.actions().map((a) => a.id)).not.toContain('delete');
  });

  it('offers No-show before the appointment’s time: pressing it, the server says why not (APPOINTMENT-F09)', async () => {
    const s = await setup();
    expect(s.enabled(row('4', { status: 'confirmed', start: '2999-10-19T16:00:00+02:00' }))).toContain('no_show');
  });

  it('«Charge» becomes «Go to the check» while its check is open in the till', async () => {
    const s = await setup();
    const charge = s.actions().find((a) => a.id === 'charge') as unknown as { label: (r: AppointmentRow) => string };
    expect(charge.label(s.rows[0])).toBe('Charge');
    expect(charge.label(row('4', { order_id: 'o1' }))).toBe('Go to the check');
  });

  it('«Charge» goes first, as its cash icon alone: the label is its name and tooltip', async () => {
    const s = await setup();
    const charge = s.actions().find((a) => a.id === 'charge');
    expect(charge).toMatchObject({ icon: 'cash-outline', pinned: true });
    expect(charge).not.toHaveProperty('showLabel');
  });

  it('passes the row actions and «Add appointment» on', async () => {
    const s = await setup();
    s.table().vm.$emit('action', { actionId: 'confirm', row: s.rows[0] });
    s.table().vm.$emit('add');
    expect(s.wrapper.emitted('action')).toEqual([[{ actionId: 'confirm', row: s.rows[0] }]]);
    expect(s.wrapper.emitted('add')).toHaveLength(1);
    expect(s.prop('addable')).toBe(true);
  });
});

// hub#5071: a search or the agenda's status filter that leaves nothing on screen is not a free day or week.
describe('AppointmentList: what its empty notice says', () => {
  const NONE_MATCH = 'No appointments match your search or filter.';
  const WEEK = 'No appointments this week.';
  const notice = (s: Awaited<ReturnType<typeof setup>>) => s.wrapper.get('[data-testid="appointment-list-empty"]').text();
  const search = (s: Awaited<ReturnType<typeof setup>>, words: string) => ionValue(s.wrapper.get('ion-searchbar').element, words, 'ionInput');

  it('a search that hides every appointment of the week says none matches, not that the week has none', async () => {
    const s = await setup({ withDay: true, emptyMessage: WEEK });
    await search(s, 'zzqa');
    expect(notice(s)).toBe(NONE_MATCH);
    await search(s, '');
    expect(s.wrapper.findAll('[data-testid="appointment-list-row"]')).toHaveLength(3);
  });

  it('the agenda\'s status filter with no appointment of that status says none matches too', async () => {
    expect(notice(await setup({ rows: [], filtered: true, emptyMessage: WEEK }))).toBe(NONE_MATCH);
  });

  it('says it in Spanish too', async () => {
    const m = await mountAppointment(AppointmentList, { props: { rows: [], canAdd: true, canDelete: true, filtered: true }, locale: 'es' });
    expect(m.wrapper.get('[data-testid="appointment-list-empty"]').text()).toBe('Ninguna cita coincide con la búsqueda o el filtro.');
  });

  it('with nothing searched nor filtered, an empty day or week says it has none', async () => {
    expect(notice(await setup({ rows: [] }))).toBe('No appointments for this day.');
    expect(notice(await setup({ rows: [], emptyMessage: WEEK }))).toBe(WEEK);
  });
});
