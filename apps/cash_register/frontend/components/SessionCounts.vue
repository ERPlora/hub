<script setup lang="ts">
// The counts of a session (CASH_REGISTER-F06, F11; the old detail's «Counts» table) in a server-side
// DataTable, newest first, 50 a page: When, Count type,
// Total counted and Notes. They re-run by themselves when a count is recorded.
import { type DataTableColumn, DataTable, EmptyState, formatDateTime } from '@erplora/ui/components';
import { computed } from 'vue';

import { useServerTable } from '../composables/useServerTable';
import { useLocale, useT } from '../composables/useT';
import { formatMoney, useBusinessMoney } from '../lib/money';
import type { CountOut } from '../operations/counts';

const props = defineProps<{ sessionId: string }>();

const t = useT();
const locale = useLocale();
const business = useBusinessMoney();

const table = useServerTable('cash_register.count.list', {
  sort: 'counted_at',
  dir: 'desc',
  maxSearch: 0,
  filters: () => ({ session_id: props.sessionId }),
});
const { data: result, status, error, refresh } = table;

const tableError = computed(() => (status.value === 'error' ? (error.value?.message ?? t('cash_register.detail.loadError')) : undefined));
const when = (row: CountOut): string => formatDateTime(row.counted_at, locale.value);

const columns = computed<DataTableColumn<CountOut>[]>(() => [
  { key: 'counted_at', label: t('cash_register.counts.columns.when'), sortable: true, minWidth: '12rem', format: (_, row) => when(row) },
  { key: 'type', label: t('cash_register.counts.columns.type'), sortable: true, priority: 2, format: (_, row) => t(`cash_register.countTypes.${row.type}`) },
  {
    key: 'total',
    label: t('cash_register.counts.columns.total'),
    sortable: true,
    align: 'right',
    priority: 1,
    format: (_, row) => formatMoney(row.total, locale.value, business.value),
  },
  { key: 'notes', label: t('cash_register.counts.columns.notes'), priority: 3, format: (_, row) => row.notes || '—' },
]);
</script>

<template>
  <DataTable
    testid="cash-register-session-counts"
    server-side
    :rows="result?.rows ?? []"
    :total="result?.total ?? 0"
    :page="table.page.value"
    :page-size="table.pageSize.value"
    :page-size-chooser="false"
    :sort="table.sort.value"
    :sort-dir="table.dir.value"
    :entity-label="{ one: $t('cash_register.counts.entity.one'), many: $t('cash_register.counts.entity.many') }"
    :loading="status === 'loading'"
    :error="tableError"
    :labels="{ loading: $t('cash_register.detail.loading'), retry: $t('cash_register.live.retry') }"
    :columns="columns"
    route-query="counts"
    @page-change="table.goToPage"
    @load-more="table.loadMore"
    @sort-change="table.setSort"
    @retry="refresh()"
  >
    <template #empty>
      <EmptyState
        data-testid="cash-register-session-counts-empty"
        icon="keypad-outline"
        :heading="$t('cash_register.detail.noCounts')"
      />
    </template>
  </DataTable>
</template>
