<script setup lang="ts">
// Sales orders → Orders (SALES_ORDER-F08 to F12): the orders, newest first and live, searched by number or customer and
// filtered by state, each with its total («≈» while a line waits for its weight). «View» opens it, at an address of
// its own; a pending one is delivered and invoiced from its row, changed or cancelled (asking first); any one is
// repeated on a new order.
import {
  DataTable,
  type DataTableAction,
  type DataTableActionEvent,
  type DataTableFilters,
  EmptyState,
  formatDateTime,
  formatMoney,
  StatusPill,
  tablePaging,
  useConfirm,
  useLiveList,
  useRecordWindow,
  useServerTable,
} from '@erplora/ui/components';
import { useCommand, useLiveClient } from '@erplora/ui/sdk';
import { AppPage, toastError, toastSuccess, useSession } from '@erplora/ui/shell';
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';

import { useAppTabs } from '../../../../base/frontend/lib/app-tabs';
import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { useBusinessMoney } from '../../../../base/frontend/lib/money';
import { useWindowMount } from '../../../../base/frontend/lib/window-mount';
import { useBusinessZone, useWallNow } from '../../../../base/frontend/lib/zone';
import DeliverModal from '../components/DeliverModal.vue';
import OrderViewModal from '../components/OrderViewModal.vue';
import { useOrderColumns } from '../composables/useOrderColumns';
import { useMayDeliver } from '../composables/useMayDeliver';
import { type DraftItem, useOrderDraft } from '../composables/useOrderDraft';
import { about } from '../lib/estimated';
import { statusIcon, statusTone } from '../lib/status';
import type { DeliverIn, OrderListIn, OrderOut, OrderRow } from '../../../../frontend/generated/operation-types/sales_order';
import { readFailure } from '../../../../base/frontend/lib/live-read';

type Sort = NonNullable<OrderListIn['sort']>;

const tabs = useAppTabs('sales_order');
const { t, locale } = useBaseI18n();
const session = useSession();
const router = useRouter();
const money = useBusinessMoney();
const zone = useBusinessZone();
const { confirm } = useConfirm();
const client = useLiveClient();
const canManage = computed(() => session.can('sales_order.manage'));
const mayDeliver = useMayDeliver();

const filters = ref<DataTableFilters>({});
const statusFilter = computed(() => {
  const chosen = filters.value.status;
  return chosen === 'pending' || chosen === 'invoiced' || chosen === 'cancelled' ? (chosen as OrderRow['status']) : undefined;
});
const table = useServerTable<Sort, 'split'>({
  operation: 'sales_order.order.list',
  sort: '-created_at',
  sortForm: 'split',
  filters: () => (statusFilter.value ? { status: statusFilter.value } : {}),
  narrowed: () => statusFilter.value !== undefined,
});
const paging = tablePaging(table);
const { data, status, pending: listPending, error, refresh } = useLiveList('sales_order.order.list', () => table.query.value, () => table.windows.value);
const columns = useOrderColumns();

const { record, shown: viewing, open: viewOpen, show: view } = useRecordWindow<Pick<OrderRow, 'id'>>({
  rows: () => data.value?.rows ?? [],
  read: (id) => client.api.call('sales_order.order.get', { id }),
  readError: () => t('sales_order.view.loadError'),
});
const { mounted: viewMounted, dismissed: viewDismissed } = useWindowMount(viewOpen);

const { today } = useWallNow(() => zone.value);
const draft = useOrderDraft(today);
const delivering = ref<OrderOut | null>(null);
const deliverOpen = computed({ get: () => delivering.value !== null, set: (open) => (delivering.value = open ? delivering.value : null) });
const deliverCommand = useCommand('sales_order.order.deliver');
const cancelCommand = useCommand('sales_order.order.cancel');

const pending = (row: OrderRow) => row.status !== 'pending';
const actions = computed<DataTableAction<OrderRow>[]>(() => [
  { id: 'view', label: t('sales_order.orders.actions.view'), icon: 'ion:eye', ariaLabel: (row) => `${t('sales_order.orders.actions.view')}: ${row.number}` },
  ...(mayDeliver.value ? [{ id: 'deliver', label: t('sales_order.orders.actions.deliver'), icon: 'ion:receipt-outline', pinned: true, hidden: pending }] : []),
  ...(canManage.value
    ? [
        { id: 'repeat', label: t('sales_order.orders.actions.repeat'), icon: 'ion:refresh-outline', menuOnly: true },
        { id: 'change', label: t('sales_order.orders.actions.change'), icon: 'ion:create-outline', menuOnly: true, hidden: pending },
        { id: 'cancel', label: t('sales_order.orders.actions.cancel'), icon: 'ion:close-circle-outline', color: 'danger', menuOnly: true, hidden: pending },
      ]
    : []),
]);

const amount = (row: OrderRow) => about(formatMoney(row.total_amount, locale.value, money.value), row.estimated);

/** The order to deliver as it is now, with the kilos already `weighed` of each line that still has the boxes they were
 *  weighed for: with other boxes, the line is weighed again. */
async function readForDelivery(id: string, weighed: DraftItem[] = []): Promise<void> {
  const order = await client.api.call('sales_order.order.get', { id });
  draft.load(order, { id: order.customer_id, name: order.customer_name, tax_id: '', city: '', last_order_at: null, owed: null, overdue: null, overdue_count: null });
  for (const item of weighed) {
    const same = order.lines.some((line) => line.product_id === item.productId && line.boxes === item.boxes);
    if (same && item.kilos !== null) draft.setKilos(item.productId, item.kilos);
  }
  delivering.value = order;
}

async function openDelivery(row: OrderRow | OrderOut): Promise<void> {
  viewOpen.value = false;
  // The kilos weighed for this same order in a delivery closed without invoicing are still its own.
  const weighed = draft.editing.value?.id === row.id ? [...draft.items.value] : [];
  draft.reset();
  deliverCommand.error.value = null;
  await readForDelivery(row.id, weighed);
}

async function deliver(choice: { payment: DeliverIn['payment']; days: NonNullable<DeliverIn['days']> }): Promise<void> {
  const order = delivering.value;
  if (!order) return;
  try {
    const done = await deliverCommand.run({ id: order.id, order_version: order.version, weights: draft.weightsIn(), ...choice });
    delivering.value = null;
    toastSuccess(t('sales_order.deliver.issued', { number: done.invoice_number }));
  } catch {
    // The window says why (its `error`) and stays open; an order someone changed meanwhile shows as it is now.
    if (deliverCommand.error.value?.code === 'sales_order.order_changed') {
      await readForDelivery(order.id, [...draft.items.value]).catch((failure: unknown) => toastError(failure instanceof Error ? failure.message : String(failure)));
    }
  }
}

async function cancel(row: OrderRow): Promise<void> {
  const yes = await confirm({
    title: t('sales_order.cancel.title', { number: row.number }),
    message: `${row.customer_name || t('sales_order.deletedCustomer')} · ${amount(row)}`,
    confirmLabel: t('sales_order.cancel.confirm'),
    cancelLabel: t('sales_order.cancel.back'),
    tone: 'danger',
  });
  if (!yes) return;
  try {
    await cancelCommand.run({ id: row.id });
    toastSuccess(t('sales_order.cancel.done', { number: row.number }));
  } catch (failure) {
    toastError(failure instanceof Error ? failure.message : String(failure));
  }
}

function onAction({ actionId, row }: DataTableActionEvent<OrderRow>): void {
  if (actionId === 'view') view(row);
  else if (actionId === 'deliver') void openDelivery(row);
  else if (actionId === 'repeat') void router.push(`/sales_order/new?repeat=${row.id}`);
  else if (actionId === 'change') void router.push(`/sales_order/new?change=${row.id}`);
  else if (actionId === 'cancel') void cancel(row);
}
</script>

<template>
  <AppPage
    :title="$t('sales_order.title')"
    :tabs="tabs"
    :tabs-label="$t('sales_order.tabs.label')"
    content-layout="fill"
  >
    <DataTable
      v-model:search="table.search.value"
      v-model:record="record"
      testid="sales-order-orders"
      server-side
      searchable
      fill
      route-query
      :table="table"
      :filters="statusFilter ? { status: statusFilter } : {}"
      :rows="data?.rows ?? []"
      :total="data?.total ?? 0"
      v-bind="paging"
      :loading="listPending"
      :error="readFailure(status, error, data !== undefined)?.message"
      :search-placeholder="$t('sales_order.orders.search')"
      :entity-label="{ one: $t('sales_order.orders.entity.one'), many: $t('sales_order.orders.entity.many') }"
      :labels="{ loadError: $t('sales_order.orders.loadError'), retry: $t('sales_order.retry') }"
      :columns="columns"
      :actions="actions"
      @filters-change="filters = $event"
      @action="onAction"
      @retry="refresh()"
    >
      <template #customer="{ row }">
        <span data-testid="sales-order-order-customer">{{ row.customer_name || $t('sales_order.deletedCustomer') }}</span>
      </template>
      <template #date="{ row }">
        {{ formatDateTime(row.created_at, locale, { only: 'day', timeZone: zone }) }}
      </template>
      <template #delivery="{ row }">
        {{ formatDateTime(row.delivery_date, locale, { only: 'day', timeZone: zone }) }}
      </template>
      <template #total="{ row }">
        <span
          data-testid="sales-order-order-total"
          :title="row.estimated ? $t('sales_order.orders.estimated') : undefined"
        >{{ amount(row) }}</span>
      </template>
      <template #status="{ row }">
        <StatusPill
          size="sm"
          :label="$t(`sales_order.status.${row.status}`)"
          :tone="statusTone(row.status)"
          :icon="statusIcon(row.status)"
        />
      </template>
      <template #empty>
        <EmptyState
          icon="document-text-outline"
          :heading="table.filtered.value ? $t('sales_order.orders.noResults') : $t('sales_order.orders.empty')"
          :message="table.filtered.value || !canManage ? undefined : $t('sales_order.orders.emptyMessage')"
        />
      </template>
    </DataTable>
    <DeliverModal
      v-model:open="deliverOpen"
      :draft="draft"
      :customer-name="delivering?.customer_name ?? ''"
      :number="delivering?.number ?? ''"
      :today="today"
      :pending="deliverCommand.pending.value"
      :error="deliverCommand.error.value"
      :tax-changed="delivering?.tax_changed"
      @confirm="deliver"
    />
    <!-- The order's window comes and goes last: Ionic moves a presented window out of the page, and what is added
         must not be placed beside it. -->
    <OrderViewModal
      v-if="viewMounted && viewing"
      :key="viewing.id"
      v-model:open="viewOpen"
      :order-id="viewing.id"
      @deliver="openDelivery"
      @did-dismiss="viewDismissed"
    />
  </AppPage>
</template>
