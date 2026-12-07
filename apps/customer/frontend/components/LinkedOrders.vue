<script setup lang="ts">
// «Linked orders» of a card (CUSTOMER-F19): a server-side table of the orders the till linked to this customer (the
// open check, the cart), the latest first, each by its short id and when it was linked; live.
import { DataTable, type DataTableColumn, EmptyState, formatDateTime } from '@erplora/ui/components';
import { computed } from 'vue';

import { useCustomerI18n } from '../lib/useCustomerI18n';
import { useListState } from '../lib/useListState';
import { useLiveList } from '../lib/useLiveList';
import type { OrderRow } from '../operations/orders';

const props = defineProps<{ customerId: string }>();

const { t, locale } = useCustomerI18n();

const list = useListState({ sort: 'linked_at', descending: true });
const live = useLiveList('customer.order.list', () => ({ customer_id: props.customerId }), list.windows);
list.followResult(live.data);

/** The last 8 characters of the id: enough to tell orders apart on screen; the whole one in the title. */
const shortId = (id: string): string => id.replace(/-/g, '').slice(-8);

const columns = computed<DataTableColumn<OrderRow>[]>(() => [
  { key: 'order_id', label: t('customer.orders.columns.order'), cell: 'order' },
  { key: 'linked_at', label: t('customer.orders.columns.linked'), priority: 1, format: (_, row) => formatDateTime(row.linked_at, locale.value) },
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
    :loading="live.status.value === 'loading'"
    :error="live.status.value === 'error' ? live.error.value?.message || t('customer.orders.loadError') : undefined"
    :labels="{ loadError: t('customer.orders.loadError'), retry: t('customer.live.retry') }"
    :columns="columns"
    @page-change="list.goToPage"
    @load-more="list.loadMore"
    @page-size-change="list.setPageSize"
    @retry="live.refresh()"
  >
    <template #order="{ row }">
      <span
        :title="row.order_id"
        :data-testid="`customer-orders-row-${row.order_id}-order`"
      >{{ t('customer.orders.order', { id: shortId(row.order_id) }) }}</span>
    </template>
    <template #empty>
      <EmptyState
        data-testid="customer-orders-empty"
        icon="receipt-outline"
        :heading="t('customer.orders.empty')"
      />
    </template>
  </DataTable>
</template>
