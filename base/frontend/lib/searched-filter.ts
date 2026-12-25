// A list's filter that searches the server (a supplier, a person, a payment method), with the name of what it holds.
// The address keeps only the value, so after a reload or from a link nobody has searched for it here: its name is read
// then. The panel, «Analyze» and «Download» all say `selected`.
import type { DataTableFilterOption, DataTableLookupFilter } from '@erplora/ui/components';
import { computed, type ComputedRef, reactive, watch } from 'vue';

import { useT } from './translate';

export interface SearchedFilterSource {
  /** What the filter holds now. */
  value: () => string | undefined;
  /** The first matches of what is typed. */
  search: (text: string) => Promise<DataTableFilterOption[]>;
  /** The name of a value nobody searched for here, as `search` would offer it; rejected when it cannot be read. */
  nameOf: (value: string) => string | Promise<string>;
}

export function useSearchedFilter({ value, search, nameOf }: SearchedFilterSource): ComputedRef<DataTableLookupFilter> {
  const t = useT();
  /** Each value's name; `null`, one that could not be read (gone, or not for this person). */
  const names = reactive<Record<string, string | null>>({});

  async function load(text: string): Promise<DataTableFilterOption[]> {
    const options = await search(text);
    for (const option of options) names[option.value] = option.label;
    return options;
  }

  async function read(held: string): Promise<void> {
    try {
      const name = nameOf(held);
      names[held] = typeof name === 'string' ? name : await name;
    } catch {
      names[held] ??= null;
    }
  }

  watch(
    value,
    (held) => {
      if (held && !names[held]) void read(held);
    },
    { immediate: true, flush: 'sync' },
  );

  function nameSaid(held: string): string {
    const name = names[held];
    return name === undefined ? '…' : (name ?? t('base.filter.unnamed'));
  }

  return computed(() => {
    const held = value();
    return { type: 'lookup', load, ...(held ? { selected: { value: held, label: nameSaid(held) } } : {}) };
  });
}
