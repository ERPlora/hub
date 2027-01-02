<script setup lang="ts">
// The lines of a session (CASH_REGISTER-F11; the old detail's «Movements» table) — or, over another query,
// the lines that fell in no session (F17) — in a server-side DataTable, newest first, 50 a page: When, Type (the
// app, for a line another app recorded), Amount with its sign, Method, Concept (the document a sale line is) and Who.
// The sale lines are Sales' own, read by the server; they re-run by themselves on a sale, a movement or a close.
import { type DataTableColumn, DataTable, EmptyState, formatDateTime, useLiveList, useServerTable } from '@erplora/ui/components';
import { computed } from 'vue';

import { useLocale, useT } from '../composables/useT';
import { conceptOf, methodOf, typeOf } from '../lib/lines';
import { formatSignedMoney, useBusinessMoney } from '../lib/money';
import type { MovementListIn, MovementRow } from '../../../../frontend/generated/operation-types/cash_register';
import { whoDidIt } from '../../../../base/frontend/lib/who-acted';
import { useBusinessZone } from '../../../../base/frontend/lib/zone';
import { readFailed } from '../../../../base/frontend/lib/live-read';

const props = defineProps<{
  /** Which lines: `{ session_id }` of a session, or `{ unassigned: true }`. */
  query: Pick<MovementListIn, 'session_id' | 'unassigned'>;
  /** Prefix of the table's `data-testid` hooks. */
  testid: string;
  /** What an empty list says. */
  emptyMessage: string;
  /** The table's state in the address, as `DataTable` takes it: on the session's screen, not in a dialog. */
  routeQuery?: boolean | string;
  /** The heading of the table's bar. */
  title?: string;
}>();

const t = useT();
const locale = useLocale();
const zone = useBusinessZone();
const business = useBusinessMoney();

const table = useServerTable({
  sort: '-created_at',
  sortForm: 'split',
  maxSearch: 100,
  filters: () => props.query,
});
const { data: result, status, pending, error, refresh } = useLiveList('cash_register.movement.list', () => table.query.value as MovementListIn, () => table.windows.value);

const tableError = computed(() => (readFailed(status.value, error.value, result.value !== undefined) ? (error.value?.message ?? t('cash_register.detail.loadError')) : undefined));
const when = (row: MovementRow): string => formatDateTime(row.created_at, locale.value, { timeZone: zone.value });

const columns = computed<DataTableColumn<MovementRow>[]>(() => [
  { key: 'created_at', label: t('cash_register.lines.columns.when'), sortable: true, minWidth: '12rem', format: (_, row) => when(row) },
  { key: 'type', label: t('cash_register.lines.columns.type'), sortable: true, priority: 3, format: (_, row) => typeOf(row, t) },
  {
    key: 'amount',
    label: t('cash_register.lines.columns.amount'),
    sortable: true,
    align: 'right',
    priority: 1,
    format: (_, row) => formatSignedMoney(row.signed_amount, locale.value, business.value),
  },
  { key: 'method_type', label: t('cash_register.lines.columns.method'), sortable: true, priority: 4, format: (_, row) => methodOf(row, t) },
  { key: 'description', label: t('cash_register.lines.columns.concept'), priority: 2, format: (_, row) => conceptOf(row, t) },
  { key: 'created_by', label: t('cash_register.lines.columns.who'), priority: 5, format: (_, row) => whoDidIt(t, row.created_by, row.by_platform) },
]);
</script>

<template>
  <DataTable
    :testid="testid"
    :title="title"
    server-side
    row-key="key"
    :rows="result?.rows ?? []"
    :total="result?.total ?? 0"
    :page="table.page.value"
    :page-size="table.pageSize.value"
    :page-size-chooser="false"
    :sort="table.sort.value"
    :sort-dir="table.dir.value"
    :entity-label="{ one: $t('cash_register.lines.entity.one'), many: $t('cash_register.lines.entity.many') }"
    :loading="pending"
    :error="tableError"
    :labels="{ loading: $t('cash_register.detail.loading'), retry: $t('cash_register.live.retry') }"
    :columns="columns"
    :route-query="routeQuery"
    @page-change="table.goToPage"
    @load-more="table.loadMore"
    @sort-change="table.setSort"
    @retry="refresh()"
  >
    <template #empty>
      <EmptyState
        :data-testid="`${testid}-empty`"
        icon="swap-vertical-outline"
        :heading="emptyMessage"
      />
    </template>
  </DataTable>
</template>
