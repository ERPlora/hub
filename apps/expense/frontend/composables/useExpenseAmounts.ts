import { useLiveClient } from '@erplora/ui/sdk';
import { readonly, ref, watch, type Ref } from 'vue';

import { mapConcurrent } from '../lib/mapConcurrent';
import type { ExpenseDetail, ExpenseRow } from '../operations/expense';

export interface ExpenseAmounts {
  base: number;
  vat: number;
}

function amountsOf(detail: ExpenseDetail): ExpenseAmounts {
  return {
    base: detail.vat_breakdown.reduce((sum, line) => sum + line.base, 0),
    vat: detail.vat_breakdown.reduce((sum, line) => sum + line.tax, 0),
  };
}

export function useExpenseAmounts(rows: Ref<readonly ExpenseRow[]>) {
  const client = useLiveClient();
  const values = ref<Record<string, ExpenseAmounts>>({});
  const failed = ref(false);
  let generation = 0;

  async function load(): Promise<void> {
    const mine = ++generation;
    const current = rows.value;
    if (!current.length) {
      values.value = {};
      failed.value = false;
      return;
    }
    const reads = await mapConcurrent(current, async (row): Promise<PromiseSettledResult<ExpenseDetail>> => {
      try {
        return { status: 'fulfilled', value: await client.api.call('expense.expense.get', { id: row.id }) };
      } catch (reason) {
        return { status: 'rejected', reason };
      }
    });
    if (mine !== generation) return;
    const next: Record<string, ExpenseAmounts> = {};
    reads.forEach((read, index) => {
      if (read.status === 'fulfilled') next[current[index].id] = amountsOf(read.value);
    });
    values.value = next;
    failed.value = reads.some((read) => read.status === 'rejected');
  }

  watch(rows, () => void load(), { immediate: true });
  return { values: readonly(values), failed: readonly(failed), retry: load };
}
