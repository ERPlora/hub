<script setup lang="ts">
// «Purchases» of a card (CUSTOMER-F23): a server-side table of its sales, newest first, sortable by date, amount and
// status and filtered by status; live (`customer.purchase.list` re-runs when a sale is paid, voided or refunded). A
// refund is a line of its own, its amount negative (F22). Each amount in the currency its sale was paid in (a record
// is never rewritten), one without, in the business's (customer-business-currency).
import {
  DataTable,
  type DataTableColumn,
  type DataTableFilters,
  EmptyState,
  formatDateTime,
  formatMoney,
  StatusPill,
  useLiveList,
  useServerTable,
} from '@erplora/ui/components';
import { computed, ref } from 'vue';

import { recordMoney, useBusinessMoney } from '../lib/money';
import { withDescending } from '../lib/listSort';
import { useCustomerI18n } from '../lib/useCustomerI18n';
import type { PurchaseListIn, PurchaseRow } from '../../../../frontend/generated/operation-types/customer';
import { useBusinessZone } from '../../../../base/frontend/lib/zone';
import { readFailed } from '../../../../base/frontend/lib/live-read';

const props = defineProps<{ customerId: string }>();

const { t, locale } = useCustomerI18n();
const zone = useBusinessZone();
const money = useBusinessMoney();

type Status = PurchaseRow['status'];
const STATUSES: Status[] = ['confirmed', 'voided', 'refunded'];
/** How each status reads and its tone. */
const LOOK: Record<Status, { label: string; tone: 'success' | 'neutral' | 'warning' }> = {
  confirmed: { label: 'customer.purchases.confirmed', tone: 'success' },
  voided: { label: 'customer.purchases.voided', tone: 'neutral' },
  refunded: { label: 'customer.purchases.refunded', tone: 'warning' },
};

const list = useServerTable<NonNullable<PurchaseListIn['sort']>, 'split'>({ sort: '-recorded_at', sortForm: 'split' });
const filters = ref<DataTableFilters>({});
const live = useLiveList(
  'customer.purchase.list',
  () => ({ customer_id: props.customerId, ...(filters.value.status ? { status: filters.value.status as Status } : {}), ...withDescending(list.query.value) }),
  () => list.windows.value,
);

function onFilters(now: DataTableFilters): void {
  filters.value = now;
  list.restart({ narrowed: Object.keys(now).length > 0 });
}

const columns = computed<DataTableColumn<PurchaseRow>[]>(() => [
  { key: 'recorded_at', label: t('customer.purchases.date'), sortable: true, format: (_, row) => formatDateTime(row.recorded_at, locale.value, { timeZone: zone.value }) },
  {
    key: 'amount',
    label: t('customer.purchases.amount'),
    sortable: true,
    priority: 1,
    align: 'right',
    format: (_, row) => formatMoney(row.amount, locale.value, recordMoney(row, money.value)),
  },
  {
    key: 'status',
    label: t('customer.purchases.status'),
    sortable: true,
    priority: 2,
    cell: 'status',
    filter: { type: 'select', options: STATUSES.map((value) => ({ value, label: t(LOOK[value].label) })) },
  },
]);
</script>

<template>
  <DataTable
    v-if="live.error.value?.code !== 'app_inactive'"
    testid="customer-purchases"
    server-side
    :title="t('customer.purchases.heading')"
    :rows="live.data.value?.rows ?? []"
    :total="live.data.value?.total ?? 0"
    :page="list.page.value"
    :page-size="list.pageSize.value"
    :sort="list.sort.value"
    :sort-dir="list.dir.value"
    :filters="filters"
    :entity-label="{ one: t('customer.purchases.entity.one'), many: t('customer.purchases.entity.many') }"
    :loading="live.pending.value"
    :error="readFailed(live.status.value, live.error.value, live.data.value !== undefined) ? live.error.value?.message || t('customer.purchases.loadError') : undefined"
    :labels="{ loadError: t('customer.purchases.loadError'), retry: t('customer.live.retry') }"
    :columns="columns"
    route-query="purchases"
    fill
    @filters-change="onFilters"
    @page-change="list.goToPage"
    @load-more="list.loadMore"
    @page-size-change="list.setPageSize"
    @sort-change="list.setSort"
    @retry="live.refresh()"
  >
    <template #status="{ row }">
      <StatusPill
        size="sm"
        :tone="LOOK[row.status].tone"
        :label="t(LOOK[row.status].label)"
      />
    </template>
    <template #empty>
      <EmptyState
        data-testid="customer-purchases-empty"
        icon="receipt-outline"
        :heading="list.filtered.value ? t('customer.list.noResults') : t('customer.purchases.empty')"
      />
    </template>
  </DataTable>
</template>
