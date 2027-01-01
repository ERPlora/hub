// The business's own fields in the directory (STAFF-F01, F02): it filters by them and writes them in its download, and
// the dialog it opens shows the person's.
import type { Component } from 'vue';
import { DataTable } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';

import { flush, mountStaff, page } from '../__tests__/mount-staff';
import { member } from '../__tests__/rows';
import MemberFormModal from '../components/MemberFormModal.vue';
import MembersPage from './MembersPage.vue';

const row = (id: string, name: string, field_type: string) => ({
  id, entity: 'staff.member', name, field_type, options: [], is_required: false, sort_order: 0, is_active: true,
});
const ANA = { ...member('m1'), hourly_rate: null, field_values: { locker: '12' } };

async function setup() {
  const m = await mountStaff(MembersPage, { path: '/staff/members' });
  await m.live();
  await m.result('base.record_field.list', page([row('locker', 'Locker', 'text'), row('keys', 'Keys', 'boolean')]));
  await m.result('staff.member.list', page([ANA]));
  const table = m.wrapper.findComponent(DataTable as unknown as Component);
  return { ...m, table, prop: <T>(name: string) => (table.props() as Record<string, unknown>)[name] as T };
}

describe('MembersPage: the custom fields of the business', () => {
  it('writes them in the download and filters by a yes or no', async () => {
    const s = await setup();
    expect(s.prop<{ key: string; exportOnly?: boolean }[]>('columns').slice(-2).map((c) => [c.key, c.exportOnly])).toEqual([['field_values.locker', true], ['field_values.keys', true]]);
    expect(s.prop<{ key: string }[]>('filterFields').at(-1)?.key).toBe('field:keys');
    s.table.vm.$emit('update:filters', { 'field:keys': 'false', status: 'active' });
    await flush();
    const asked = s.client.stream.subscriptions('staff.member.list').at(-1)?.params;
    expect(asked).toMatchObject({ field_filters: ['keys:false'], status: 'active' });
    expect(asked).not.toHaveProperty('field:keys');
  });

  it('the dialog opens with what the row says, and a new one with none', async () => {
    const s = await setup();
    s.table.vm.$emit('rowClick', ANA);
    await flush();
    const form = s.wrapper.findComponent(MemberFormModal);
    const valued = () => form.props('customFields')!.map((f) => [f.field_id, f.value]);
    expect(valued()).toEqual([['locker', '12'], ['keys', '']]);
    s.table.vm.$emit('add');
    await flush();
    expect(valued()).toEqual([['locker', ''], ['keys', '']]);
  });
});
