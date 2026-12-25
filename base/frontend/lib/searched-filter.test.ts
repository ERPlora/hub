// A list's filter that searches the server, held by its internal value (an id, a key, a stored name): the panel, the
// heading of a report and that of a downloaded file all read its name from `selected`, also when the value came from
// the address and nobody searched for it on this screen.
import type { DataTableLookupFilter } from '@erplora/ui/components';
import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import { type ComputedRef, defineComponent, h, ref } from 'vue';

import { filterTexts } from './filter-texts';
import { type SearchedFilterSource, useSearchedFilter } from './searched-filter';

function setup(source: Partial<SearchedFilterSource> = {}, start?: string) {
  const value = ref<string | undefined>(start);
  const nameOf = vi.fn(source.nameOf ?? (async (id: string) => `Name of ${id}`));
  let filter!: ComputedRef<DataTableLookupFilter>;
  const Host = defineComponent({
    setup() {
      filter = useSearchedFilter({ value: () => value.value, search: source.search ?? (async () => []), nameOf });
      return () => h('div');
    },
  });
  mount(Host, { global: { config: { globalProperties: { $t: (key: string) => key } as never } } });
  return { value, nameOf, filter };
}

describe('useSearchedFilter', () => {
  it('names the value the address brought, never searched for here', async () => {
    const s = setup({}, 's1');
    await flushPromises();
    expect(s.filter.value).toMatchObject({ type: 'lookup', selected: { value: 's1', label: 'Name of s1' } });
    expect(filterTexts([{ key: 'supplier_id', label: 'Supplier', ...s.filter.value }], { supplier_id: 's1' }, { locale: 'en', t: (key) => key })).toEqual(['Supplier: Name of s1']);
  });

  it('never says the internal value while its name is on the way', async () => {
    const s = setup({ nameOf: () => new Promise<string>(() => undefined) }, 's1');
    await flushPromises();
    expect(s.filter.value.selected).toEqual({ value: 's1', label: '…' });
  });

  it('says it has no name to show when it cannot be read, without failing', async () => {
    const s = setup({ nameOf: () => Promise.reject(new Error('permission_denied')) }, 's1');
    await flushPromises();
    expect(s.filter.value.selected).toEqual({ value: 's1', label: 'base.filter.unnamed' });
  });

  it('keeps the name of what it offered, and does not ask for it', async () => {
    const s = setup({ search: async () => [{ value: 's2', label: 'Iberdrola' }] });
    expect(s.filter.value.selected).toBeUndefined();
    expect(await s.filter.value.load('iber')).toEqual([{ value: 's2', label: 'Iberdrola' }]);
    s.value.value = 's2';
    await flushPromises();
    expect(s.filter.value.selected).toEqual({ value: 's2', label: 'Iberdrola' });
    expect(s.nameOf).not.toHaveBeenCalled();
  });

  it('a search that found the name wins over a reading that failed after it', async () => {
    let refuse!: (why: Error) => void;
    const s = setup({ search: async () => [{ value: 's1', label: 'Iberdrola' }], nameOf: () => new Promise<string>((_, reject) => { refuse = reject; }) }, 's1');
    await s.filter.value.load('iber');
    refuse(new Error('offline'));
    await flushPromises();
    expect(s.filter.value.selected?.label).toBe('Iberdrola');
  });

  it('asks again for a name it could not read when the value is set again', async () => {
    const nameOf = vi.fn<(id: string) => Promise<string>>().mockRejectedValueOnce(new Error('offline')).mockResolvedValue('Iberdrola');
    const s = setup({ nameOf }, 's1');
    await flushPromises();
    s.value.value = undefined;
    await flushPromises();
    s.value.value = 's1';
    await flushPromises();
    expect(s.filter.value.selected?.label).toBe('Iberdrola');
  });

  it('a name already known is said at once', () => {
    const s = setup({ nameOf: () => 'Me' }, 'me');
    expect(s.filter.value.selected).toEqual({ value: 'me', label: 'Me' });
  });
});
