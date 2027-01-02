<script setup lang="ts">
// Online orders → Orders (ONLINE_ORDER-F05, F10, F15): the orders of the tables without an open check and those
// ordered ahead for pickup or delivery, oldest first and live, read whole as the QR codes are. «Accept» puts one into
// its table's check, or one ordered ahead into its own check, and sends it to the kitchen without asking; «Reject» asks
// first, because it cannot be undone. While an order is decided both its buttons wait, so a second tap sends nothing. A
// deleted table's order can only be rejected.
import {
  DataTable,
  type DataTableAction,
  type DataTableActionEvent,
  type DataTableColumn,
  EmptyState,
  formatDateTime,
  formatMoney,
  InlineFeedback,
  useConfirm,
  useLiveAllRows,
} from '@erplora/ui/components';
import { useCommand } from '@erplora/ui/sdk';
import { AppPage, toastError, toastSuccess, useSession } from '@erplora/ui/shell';
import { computed, ref } from 'vue';

import { orderLines } from '../lib/order-summary';
import type { WaitingOrderOut } from '../../../../frontend/generated/operation-types/online_order';
import { useAppTabs } from '../../../../base/frontend/lib/app-tabs';
import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { useBusinessMoney } from '../../../../base/frontend/lib/money';
import { formatPhone } from '../../../../base/frontend/lib/phone-display';
import { useBusinessZone } from '../../../../base/frontend/lib/zone';
import { readFailed } from '../../../../base/frontend/lib/live-read';

const tabs = useAppTabs('online_order');
const { t, locale } = useBaseI18n();
const session = useSession();
const zone = useBusinessZone();
const money = useBusinessMoney();
const { confirm } = useConfirm();
const canDecide = computed(() => session.can('online_order.change_order'));

const list = useLiveAllRows('online_order.order.list');

/** What the texts of an order ahead say it is for, by its channel. */
const AHEAD = { takeaway: 'Pickup', delivery: 'Delivery' } as const;

function tableOf(row: WaitingOrderOut): string {
  if (row.channel !== 'dine_in') {
    // The hour alone, on the business's clock: an order ahead is for the day it was sent, which «Sent» gives.
    const time = formatDateTime(row.pickup_at, locale.value, { timeZone: zone.value, only: 'time' });
    return t(`online_order.orders.${row.channel === 'delivery' ? 'deliveryAt' : 'pickupAt'}`, { time });
  }
  if (row.number === null) return t('online_order.orders.deletedTable');
  if (row.zone_name === null) return t('online_order.orders.table', { number: row.number });
  return t('online_order.orders.tableInZone', { number: row.number, zone: row.zone_name });
}

/** Who ordered it ahead, with their phone and, for delivery, where it goes; nothing for a table's order. */
function customerOf(row: WaitingOrderOut): string {
  if (row.channel === 'dine_in') return '';
  const who = row.customer_name === null ? [t('online_order.orders.deletedCustomer')] : [row.customer_name, formatPhone(row.customer_phone)];
  return [...who, row.address, row.postal_code].filter(Boolean).join(' · ');
}

/** What it orders, line by line, and for delivery its charge last. */
function linesOf(row: WaitingOrderOut): string[] {
  const lines = orderLines(row.lines, locale.value);
  if (row.channel !== 'delivery') return lines;
  const fee = row.delivery_fee ?? 0;
  const charge = fee
    ? t('online_order.orders.deliveryFee', { amount: formatMoney(fee, locale.value, money.value) })
    : t('online_order.orders.freeDelivery');
  return [...lines, charge];
}

const columns = computed<DataTableColumn<WaitingOrderOut>[]>(() => [
  // The hour of an order ahead is what it is decided by: the column keeps the room of «Delivery · 12:30 PM», and the
  // list gives up «Sent» before it cuts it.
  { key: 'table', label: t('online_order.orders.columns.table'), minWidth: '9rem', format: (_, row) => tableOf(row) },
  {
    key: 'customer',
    label: t('online_order.orders.columns.customer'),
    priority: 4,
    minWidth: '10rem',
    // Where a delivery goes is decided by too: it runs onto more lines rather than end in «…».
    cell: 'customer',
    format: (_, row) => customerOf(row),
  },
  {
    key: 'summary',
    label: t('online_order.orders.columns.summary'),
    priority: 1,
    minWidth: '10rem',
    // What the order is decided by: each line whole under the one before, never one line cut with «…».
    cell: 'summary',
    format: (_, row) => linesOf(row).join(' · '),
  },
  { key: 'total', label: t('online_order.orders.columns.total'), priority: 3, minWidth: '6rem', format: (_, row) => formatMoney(row.total, locale.value, money.value) },
  {
    key: 'created_at',
    label: t('online_order.orders.columns.createdAt'),
    priority: 2,
    // «10/14/2026, 10:05 AM» whole.
    minWidth: '11rem',
    format: (_, row) => formatDateTime(row.created_at, locale.value, { timeZone: zone.value }),
  },
]);

/** The orders being decided now. */
const busy = ref(new Set<string>());
const waits = (row: WaitingOrderOut) => busy.value.has(row.id);

const actions = computed<DataTableAction<WaitingOrderOut>[]>(() =>
  canDecide.value
    ? [
        {
          id: 'accept',
          label: t('online_order.orders.actions.accept'),
          icon: 'ion:checkmark-outline',
          color: 'success',
          pinned: true,
          hidden: (row) => row.channel === 'dine_in' && row.number === null,
          loading: waits,
        },
        {
          id: 'reject',
          label: t('online_order.orders.actions.reject'),
          icon: 'ion:close-outline',
          color: 'danger',
          loading: waits,
        },
      ]
    : [],
);

const acceptance = useCommand('online_order.order.accept');
const rejection = useCommand('online_order.order.reject');
const failure = (error: unknown) => (error instanceof Error && error.message ? error.message : t('online_order.orders.failed'));

/** A text about the row's order: by its table's number, the deleted table's own (`<key>DeletedTable`) or, ordered
 *  ahead, by who ordered it (`<key>Pickup` or `<key>Delivery`; with `DeletedCustomer` after it once their card was
 *  deleted). */
function said(row: WaitingOrderOut, key: string): string {
  if (row.channel !== 'dine_in') {
    const ahead = `${key}${AHEAD[row.channel]}`;
    return row.customer_name === null ? t(`${ahead}DeletedCustomer`) : t(ahead, { name: row.customer_name });
  }
  return row.number === null ? t(`${key}DeletedTable`) : t(key, { number: row.number });
}

async function decide(row: WaitingOrderOut, accepting: boolean): Promise<void> {
  if (waits(row)) return;
  if (!accepting) {
    const yes = await confirm({
      title: said(row, 'online_order.orders.reject.title'),
      message: t(`online_order.orders.reject.${row.channel === 'dine_in' ? 'message' : 'messageAhead'}`),
      confirmLabel: t('online_order.orders.reject.confirm'),
      tone: 'danger',
    });
    if (!yes || waits(row)) return;
  }
  busy.value.add(row.id);
  try {
    await (accepting ? acceptance : rejection).run({ id: row.id });
    toastSuccess(said(row, accepting ? 'online_order.orders.accepted' : 'online_order.orders.rejected'));
  } catch (error) {
    toastError(failure(error));
  } finally {
    busy.value.delete(row.id);
  }
}

function onAction({ actionId, row }: DataTableActionEvent<WaitingOrderOut>): void {
  void decide(row, actionId === 'accept');
}
</script>

<template>
  <AppPage
    :title="$t('online_order.title')"
    :tabs="tabs"
    :tabs-label="$t('online_order.tabs.label')"
    content-layout="fill"
  >
    <InlineFeedback
      v-if="list.status.value === 'reconnecting'"
      tone="warning"
      data-testid="online-order-orders-reconnecting"
    >
      {{ $t('online_order.orders.reconnecting') }}
    </InlineFeedback>
    <DataTable
      testid="online-order-orders"
      fill
      :rows="list.rows.value"
      row-key="id"
      :columns="columns"
      :actions="actions"
      :entity-label="{ one: $t('online_order.orders.entity.one'), many: $t('online_order.orders.entity.many') }"
      :loading="list.pending.value"
      :error="readFailed(list.status.value, list.error.value, list.complete.value) ? (list.error.value?.message ?? $t('online_order.orders.loadError')) : undefined"
      :labels="{ loadError: $t('online_order.orders.loadError'), retry: $t('online_order.orders.retry') }"
      route-query
      @action="onAction"
      @retry="list.refresh()"
    >
      <template #customer="{ row }">
        <div>{{ customerOf(row) }}</div>
      </template>
      <template #summary="{ row }">
        <div>
          <div
            v-for="(line, index) in linesOf(row)"
            :key="index"
            data-testid="online-order-orders-line"
          >
            {{ line }}
          </div>
        </div>
      </template>
      <template #empty>
        <EmptyState
          data-testid="online-order-orders-empty"
          icon="receipt-outline"
          :heading="$t('online_order.orders.empty')"
          :message="$t('online_order.orders.emptyMessage')"
        />
      </template>
    </DataTable>
  </AppPage>
</template>
