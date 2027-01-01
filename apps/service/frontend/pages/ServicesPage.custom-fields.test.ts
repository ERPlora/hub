// The business's own fields in Services (SERVICE-F01, F02): the list filters by them and writes them in its download, and
// the form it opens shows the service's.
import { DataTable } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';
import type { Component } from 'vue';

import { flush, mountService, page } from '../__tests__/mount-service';
import { service } from '../__tests__/service';
import ServiceFormModal from '../components/ServiceFormModal.vue';
import ServicesPage from './ServicesPage.vue';

const row = (id: string, name: string, field_type: string) => ({
  id, entity: 'service.service', name, field_type, options: [], is_required: false, sort_order: 0, is_active: true,
});
const COLOUR = service('s1', { field_values: { formula: '7.1' } });

async function setup() {
  const m = await mountService(ServicesPage, { path: '/service/services' });
  await m.live();
  await m.result('base.record_field.list', page([row('formula', 'Formula', 'text'), row('patch', 'Patch test', 'boolean')]));
  await m.result('service.service.list', page([COLOUR]));
  const table = m.wrapper.findComponent(DataTable as unknown as Component);
  return { ...m, table, prop: <T>(name: string) => (table.props() as Record<string, unknown>)[name] as T };
}

describe('ServicesPage: the custom fields of the business', () => {
  it('writes them in the download and filters by a yes or no', async () => {
    const s = await setup();
    expect(s.prop<{ key: string; exportOnly?: boolean }[]>('columns').slice(-2).map((c) => [c.key, c.exportOnly])).toEqual([['field_values.formula', true], ['field_values.patch', true]]);
    expect(s.prop<{ key: string }[]>('filterFields').map((f) => f.key)).toEqual(['field:patch']);
    s.table.vm.$emit('filtersChange', { 'field:patch': 'false' });
    await flush();
    expect(s.params('service.service.list').at(-1)).toMatchObject({ field_filters: ['patch:false'], offset: 0 });
  });

  it('the form opens with what the row says, and a new one with none', async () => {
    const s = await setup();
    const shown = () => (s.wrapper.findComponent(ServiceFormModal).props('customFields') ?? []).map((f) => [f.field_id, f.value]);
    s.table.vm.$emit('rowClick', COLOUR);
    await flush();
    expect(shown()).toEqual([['formula', '7.1'], ['patch', '']]);
    s.table.vm.$emit('add');
    await flush();
    expect(shown()).toEqual([['formula', ''], ['patch', '']]);
  });
});
