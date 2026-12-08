// A list of the special days screen read live behind a server-side table: the table's funnel, the query it is read with
// (the filters as the query takes them, the search and the order), which «Download» and «Analyze» read as well, and what
// the read says. A filter starts the list again from its first page.
import type { DataTableFilters } from '@erplora/ui/components';
import { computed, type Ref, ref, watch } from 'vue';

import { blockingError } from '../components/PageNotices.vue';
import { useLiveList } from './useLiveList';
import { useServerTable } from './useServerTable';

/** The lists of the special days screen. */
export type ScheduleList = 'schedule.override.list' | 'schedule.special_day.list';

export interface FilteredListOptions {
  /** The column the server sorts by at first. */
  sort: string;
  /** The funnel's filters as the query takes them. */
  filterParams: (values: DataTableFilters) => object;
}

export function useFilteredList<Op extends ScheduleList>(op: Op, options: FilteredListOptions) {
  const table = useServerTable({ sort: options.sort });
  /** The table's filters (its funnel): a filter not in use is absent. */
  const filters = ref<DataTableFilters>({});
  watch(filters, (now) => table.restart({ narrowed: Object.keys(now).length > 0 }));
  const query = computed(() => ({ ...options.filterParams(filters.value), ...table.query.value }));
  const live = useLiveList(op, () => query.value, () => table.windows.value);
  // Both lists answer a page; TypeScript cannot read that through the operation's generic output.
  table.followResult(live.data as Readonly<Ref<{ rows: readonly unknown[]; total: number; offset: number } | undefined>>);
  const blocked = computed(() => blockingError(live.error.value));
  const tableError = computed(() => (live.status.value === 'error' && !blocked.value ? live.error.value?.message : undefined));
  return { ...live, table, filters, query, blocked, tableError };
}
