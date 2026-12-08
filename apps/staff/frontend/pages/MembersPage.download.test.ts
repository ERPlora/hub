// The staff directory hands its table the query it is read with (BASE-F138, REPORTS-F09): «Download» and «Analyze»
// read every member with the search, the filters and the order the list has set, never the page on screen.
import type { DataTableColumn } from '@erplora/ui/components';
import { DataTable } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';
import type { Component } from 'vue';

import { flush, mountStaff } from '../__tests__/mount-staff';
import MembersPage from './MembersPage.vue';

async function setup() {
  const m = await mountStaff(MembersPage, { path: '/staff/members' });
  await m.live();
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  const prop = <T = unknown>(name: string) => (table().props() as Record<string, unknown>)[name] as T;
  return { table, prop };
}

describe('MembersPage: the query of the list', () => {
  it('is the members with the search, the filters and the order the list has set', async () => {
    const s = await setup();
    s.table().vm.$emit('update:filters', { status: 'active' });
    s.table().vm.$emit('sortChange', { sort: 'role_name', dir: 'desc' });
    s.table().vm.$emit('update:search', ' ana ');
    await flush();
    expect(s.prop('listQuery')).toEqual({ operation: 'staff.member.list', params: { status: 'active', search: 'ana', sort: '-role_name' } });
  });

  it('downloads the whole name, the field its first column shows', async () => {
    const s = await setup();
    expect(s.prop<DataTableColumn[]>('columns').find((column) => column.key === 'name')?.exportKey).toBe('full_name');
  });
});
