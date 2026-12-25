// The team, its roles and the time off hand their table the query they read with (BASE-F138): «Download» reads every
// row with the search, the filters and the order the list has set, never the page on screen; a filter by a person says
// whose it is and a status or a type comes out in words. One's own time off is no list of the business: no download.
import { DataTable, type DataTableColumn, type DataTableFilterField, type DataTableLookupFilter } from '@erplora/ui/components';
import { downloadList, listQueryOf, offeredListTools, provideListTools } from '@erplora/ui/testing/data-table';
import { describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { filtersSaid } from '../../../../base/frontend/__tests__/list-download';
import { flush, mountStaff, page } from '../__tests__/mount-staff';
import MembersPage from './MembersPage.vue';
import RolesPage from './RolesPage.vue';
import TimeOffPage from './TimeOffPage.vue';

/** `screen` at `path` with the shell's «Download», its list `op` answered empty. */
async function setup(screen: Component, path: string, op: 'staff.member.list' | 'staff.role.list' | 'staff.time_off.list') {
  const exportList = vi.fn(async () => {});
  const m = await mountStaff(screen, { path, provide: provideListTools({ exportList }) });
  await m.live();
  await m.result(op, page([]));
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  const prop = <T,>(name: string) => (table().props() as Record<string, unknown>)[name] as T;
  return { ...m, table, prop, exportList };
}

describe('MembersPage: the query of the list', () => {
  it('offers to download the team with the search, the filters and the order it has set, the name whole', async () => {
    const s = await setup(MembersPage, '/staff/members', 'staff.member.list');
    s.answerBy({ '/api/staff/accounts': [200, page([{ user_id: 7, name: 'Ana López', email: 'ana@example.com' }])] });
    const account = s.prop<DataTableFilterField[]>('filterFields').find((field) => field.key === 'user_id') as DataTableLookupFilter;
    await account.load('ana');
    s.table().vm.$emit('update:filters', { status: 'active', is_bookable: 'true', user_id: '7' });
    s.table().vm.$emit('update:search', ' ana ');
    await flush();

    expect(offeredListTools(s.wrapper)).toEqual(['download']);
    const params = { status: 'active', is_bookable: true, user_id: '7', search: 'ana', sort: 'name' };
    expect(listQueryOf(s.wrapper)).toEqual({ operation: 'staff.member.list', params });
    const request = await downloadList(s.wrapper, 'xlsx');
    expect(s.exportList).toHaveBeenCalledWith(request);
    expect(request).toMatchObject({ operation: 'staff.member.list', params, format: 'xlsx' });
    expect(request.columns.map((column) => column.key)).toContain('full_name');
    expect(request.columns.find((column) => column.key === 'status')?.options).toMatchObject({ active: 'Active' });
    const chosen = request.filterColumns.find((column) => column.key === 'user_id')?.filter as DataTableLookupFilter;
    expect(chosen.selected).toEqual({ value: '7', label: 'Ana López' });
  });

  it('names the account and the role a link or a reload brings, which nobody searched for', async () => {
    const s = await setup(MembersPage, '/staff/members', 'staff.member.list');
    s.answerBy({ '/api/staff/accounts': [200, page([{ user_id: 7, name: 'Ana López', email: 'ana@example.com' }])] });
    s.table().vm.$emit('update:filters', { user_id: '7', role_name: 'Stylist' });
    await flush();
    expect(filtersSaid(await downloadList(s.wrapper, 'pdf'))).toEqual(['Role: Stylist', 'Hub user: Ana López']);
  });

  it('says it has no name to show for an account that left the business', async () => {
    const s = await setup(MembersPage, '/staff/members', 'staff.member.list');
    s.answerBy({ '/api/staff/accounts': [200, page([])] });
    s.table().vm.$emit('update:filters', { user_id: '7' });
    await flush();
    expect(filtersSaid(await downloadList(s.wrapper, 'pdf'))).toEqual(['Hub user: Not available']);
  });
});

describe('RolesPage: the query of the list', () => {
  it('offers to download the roles with the search, the filters and the order it has set', async () => {
    const s = await setup(RolesPage, '/staff/roles', 'staff.role.list');
    s.table().vm.$emit('update:filters', { is_active: 'false', member_count_min: '1' });
    s.table().vm.$emit('update:search', 'sty');
    await flush();

    expect(offeredListTools(s.wrapper)).toEqual(['download']);
    const params = { is_active: false, member_count_min: 1, search: 'sty', sort: 'name' };
    expect(listQueryOf(s.wrapper)).toEqual({ operation: 'staff.role.list', params });
    expect(await downloadList(s.wrapper, 'csv')).toMatchObject({ operation: 'staff.role.list', params, format: 'csv' });
  });
});

describe('TimeOffPage: the query of the list', () => {
  it('names the person a link or a reload brings, whom nobody searched for', async () => {
    const s = await setup(TimeOffPage, '/staff/time-off', 'staff.time_off.list');
    s.answerBy({ '/api/staff/members/detail': [200, { id: 'm1', full_name: 'Bea Ruiz' }] });
    s.table().vm.$emit('update:filters', { member_id: 'm1' });
    await flush();
    expect(filtersSaid(await downloadList(s.wrapper, 'pdf'))).toEqual(['Member: Bea Ruiz']);
  });

  it('offers to download the team’s time off with its filters, the person named; one’s own has none', async () => {
    const s = await setup(TimeOffPage, '/staff/time-off', 'staff.time_off.list');
    s.answerBy({ '/api/staff/members': [200, page([{ id: 'm1', full_name: 'Bea Ruiz' }])] });
    const member = s.prop<DataTableColumn<never>[]>('columns').find((column) => column.key === 'member_name')?.filter as DataTableLookupFilter;
    await member.load('bea');
    s.table().vm.$emit('update:filters', { status: 'pending', member_id: 'm1' });
    await flush();

    expect(offeredListTools(s.wrapper)).toEqual(['download']);
    const params = { status: 'pending', member_id: 'm1', sort: '-start_date' };
    expect(listQueryOf(s.wrapper)).toEqual({ operation: 'staff.time_off.list', params });
    const request = await downloadList(s.wrapper, 'pdf');
    expect(request.columns.filter((column) => column.key.endsWith('_time') || column.key.endsWith('_date')).map((column) => [column.key, column.label])).toEqual([
      ['start_date', 'From'],
      ['end_date', 'To'],
      ['start_time', 'Each day from'],
      ['end_time', 'Each day until'],
    ]);
    expect(request.columns.find((column) => column.key === 'leave_type')?.options).toMatchObject({ vacation: 'Vacation' });
    expect((request.filterColumns.find((column) => column.key === 'member_name')?.filter as DataTableLookupFilter).selected).toEqual({
      value: 'm1',
      label: 'Bea Ruiz',
    });

    await s.result('staff.member.mine', { member: { id: 'm1', full_name: 'Bea Ruiz' } });
    s.find('staff-time-off-whose').element.dispatchEvent(new CustomEvent('ionChange', { detail: { value: 'mine' } }));
    await flush();
    expect([listQueryOf(s.wrapper), offeredListTools(s.wrapper)]).toEqual([undefined, []]);
  });
});
