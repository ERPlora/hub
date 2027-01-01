// The business's own fields in the list of the records that take them: a column each for the download, never in the
// table, and a filter for a choice or a yes or no.
import type { DataTableFilters } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';

import { flush, mountBase } from '../__tests__/mount-base';
import { type CustomFieldList, useCustomFieldList, withoutCustomFields } from './custom-field-list';

const field = (id: string, field_type: string, options: string[] = []) => ({
  id, entity: 'customer.customer', name: id, field_type, options, is_required: false, sort_order: 0, is_active: true,
});

async function setup() {
  let list!: CustomFieldList<object>;
  const Host = defineComponent({
    setup() {
      list = useCustomFieldList('customer.customer');
      return () => h('div');
    },
  });
  const m = await mountBase(Host, { locale: 'es' });
  const call = await m.live();
  return { ...m, call, list };
}

const FIELDS = { rows: [field('pet', 'text'), field('size', 'select', ['S', 'M']), field('vip', 'boolean')], total: 3, limit: 100, offset: 0 };

describe('useCustomFieldList', () => {
  it('follows the active fields of its records, in their order', async () => {
    const s = await setup();
    expect(s.client.stream.subscriptions('base.record_field.list').map((sub) => sub.params)).toEqual([
      { entity: 'customer.customer', is_active: true, sort: 'sort_order', limit: 100 },
    ]);
    expect([s.list.columns.value, s.list.filterFields.value]).toEqual([[], []]);
  });

  it('gives a column to each for the download only, a yes or no in words', async () => {
    const s = await setup();
    await s.result(s.call, 'base.record_field.list', FIELDS);
    await flush();
    expect(s.list.columns.value).toEqual([
      { key: 'field_values.pet', label: 'pet', exportOnly: true },
      { key: 'field_values.size', label: 'size', exportOnly: true },
      { key: 'field_values.vip', label: 'vip', exportOnly: true, exportOptions: [{ value: 'true', label: 'Sí' }, { value: 'false', label: 'No' }] },
    ]);
  });

  it('filters by a choice and by a yes or no, as the server takes them', async () => {
    const s = await setup();
    await s.result(s.call, 'base.record_field.list', FIELDS);
    await flush();
    expect(s.list.filterFields.value).toEqual([
      { type: 'select', key: 'field:size', label: 'size', options: [{ value: 'S', label: 'S' }, { value: 'M', label: 'M' }] },
      { type: 'boolean', key: 'field:vip', label: 'vip' },
    ]);
    const chosen: DataTableFilters = { 'field:size': 'M', 'field:vip': 'false', source: 'phone' };
    expect(s.list.params(chosen)).toEqual({ field_filters: ['size:M', 'vip:false'] });
    expect(s.list.params({ source: 'phone' })).toEqual({});
  });

  it('a list that passes its own filters as they are leaves these out', () => {
    expect(withoutCustomFields({ 'field:size': 'M', source: 'phone' })).toEqual({ source: 'phone' });
  });

  it('gives a record its fields with what the list says it keeps, and a new one all of them empty', async () => {
    const s = await setup();
    await s.result(s.call, 'base.record_field.list', FIELDS);
    await flush();
    const valued = (record: Parameters<typeof s.list.of>[0]) => s.list.of(record).map((f) => [f.field_id, f.value]);
    expect(valued({ field_values: { pet: 'Luna', gone: 'x' } })).toEqual([['pet', 'Luna'], ['size', ''], ['vip', '']]);
    expect(valued(null)).toEqual([['pet', ''], ['size', ''], ['vip', '']]);
    expect(s.list.of(null)[1]).toEqual({ field_id: 'size', name: 'size', field_type: 'select', options: ['S', 'M'], is_required: false, sort_order: 0, value: '' });
  });

  it('keeps the fields of a record read on its own as that read gives them', async () => {
    const s = await setup();
    await s.result(s.call, 'base.record_field.list', FIELDS);
    await flush();
    const own = [{ ...s.list.of(null)[0], value: 'Rex' }];
    expect(s.list.of({ custom_fields: own })).toEqual(own);
  });
});
