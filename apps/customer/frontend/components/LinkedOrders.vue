<script setup lang="ts">
// «Linked orders» of a card (CUSTOMER-F19): a server-side table of the orders the till linked to this customer (the
// open check, the cart), the latest first, each as Sales names it and when it was linked; live.
import { DataTable, type DataTableColumn, EmptyState, formatDateTime, useLiveList, useServerTable } from '@erplora/ui/components';
import { computed } from 'vue';

import { useCustomerI18n } from '../lib/useCustomerI18n';
import type { OrderRow } from '../../../../frontend/generated/operation-types/customer';
import { useBusinessZone } from '../../../../base/frontend/lib/zone';
import { readFailed } from '../../../../base/frontend/lib/live-read';

const props = defineProps<{ customerId: string }>();

const { t, locale } = useCustomerI18n();
const zone = useBusinessZone();

const list = useServerTable({ sort: '-linked_at' });
const live = useLiveList('customer.order.list', () => ({ customer_id: props.customerId }), () => list.windows.value);

const columns = computed<DataTableColumn<OrderRow>[]>(() => [
  { key: 'name', label: t('customer.orders.columns.order'), format: (_, row) => row.name ?? '—' },
  { key: 'linked_at', label: t('customer.orders.columns.linked'), priority: 1, format: (_, row) => formatDateTime(row.linked_at, locale.value, { timeZone: zone.value }) },
]);
</script>

<template>
  <DataTable
    v-if="live.error.value?.code !== 'app_inactive'"
    testid="customer-orders"
    server-side
    row-key="order_id"
    :title="t('customer.orders.heading')"
    :rows="live.data.value?.rows ?? []"
    :total="live.data.value?.total ?? 0"
    :page="list.page.value"
    :page-size="list.pageSize.value"
    :entity-label="{ one: t('customer.orders.entity.one'), many: t('customer.orders.entity.many') }"
    :loading="live.pending.value"
    :error="readFailed(live.status.value, live.error.value, live.data.value !== undefined) ? live.error.value?.message || t('customer.orders.loadError') : undefined"
    :labels="{ loadError: t('customer.orders.loadError'), retry: t('customer.live.retry') }"
    :columns="columns"
    route-query="orders"
    fill
    @page-change="list.goToPage"
    @load-more="list.loadMore"
    @page-size-change="list.setPageSize"
    @retry="live.refresh()"
  >
    <template #empty>
      <EmptyState
        data-testid="customer-orders-empty"
        icon="receipt-outline"
        :heading="t('customer.orders.empty')"
      />
    </template>
  </DataTable>
</template>
