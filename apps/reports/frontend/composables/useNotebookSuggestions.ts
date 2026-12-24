// The suggested questions of a notebook: those for the data it was opened with or, opened without any, for all the
// data the person can see; three at most, as a starting point and not a menu. A list without questions of its own gets
// one that any data answers.
import { useLiveClient } from '@erplora/ui/sdk';
import { toastError } from '@erplora/ui/shell';
import { computed, shallowRef, watch } from 'vue';

import { useT } from '../../../../base/frontend/lib/translate';

const SUGGESTIONS = [
  ['sales', 'salesMonth'],
  ['sale_lines', 'saleLines'],
  ['sales', 'salesHours'],
  ['products', 'products'],
  ['customers', 'customers'],
  ['invoices', 'invoices'],
  ['cash_sessions', 'cash'],
] as const;
const ANY_DATA = 'anyData';
const SHOWN = 3;

/** `starting`: the data the notebook was opened with, `undefined` until its report is read; `canAsk`: whether the
 *  person may ask, the only one who sees the suggestions, so the data they can see is read only for them. */
export function useNotebookSuggestions(starting: () => readonly { key: string }[] | undefined, canAsk: () => boolean) {
  const client = useLiveClient();
  const t = useT();
  const visible = shallowRef<string[]>([]);

  async function readVisible(): Promise<void> {
    try {
      visible.value = (await client.api.call('reports.source.list', {})).sources.map((source) => source.key);
    } catch (failure) {
      toastError(t('reports.actionFailed', { reason: failure instanceof Error ? failure.message : String(failure) }));
    }
  }

  const openedEmpty = computed(() => canAsk() && starting()?.length === 0);
  watch(openedEmpty, (empty) => empty && void readVisible(), { immediate: true });

  return computed(() => {
    const data = starting();
    if (!data) return [];
    const keys = new Set(data.length ? data.map((source) => source.key) : visible.value);
    const own = SUGGESTIONS.filter(([key]) => keys.has(key)).map(([, name]) => name);
    const names = own.length || !data.length ? own : [ANY_DATA];
    return names.slice(0, SHOWN).map((name) => t(`reports.suggestions.${name}`));
  });
}
