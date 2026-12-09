// The query of a list its table searches and filters in the browser (Employees, Roles, the event log): their reads
// take the same search and filters, so the table's «Download» and «Analyze» read what the screen shows.
import type { DataTableFilters, DataTableListQuery } from '@erplora/ui/components';
import { computed, ref } from 'vue';

export function browserListQuery(operation: string) {
  const search = ref('');
  const filters = ref<DataTableFilters>({});
  const listQuery = computed<DataTableListQuery>(() => {
    const text = search.value.trim();
    const inUse = Object.entries(filters.value).filter(([, value]) => value !== '' && value !== undefined && value !== null);
    return { operation, params: { ...Object.fromEntries(inUse), ...(text ? { search: text } : {}) } };
  });
  return {
    listQuery,
    /** The table's `update:search`. */
    searched: (text: string) => (search.value = text),
    /** The table's `update:filters`. */
    filtered: (now: DataTableFilters) => (filters.value = now),
  };
}
