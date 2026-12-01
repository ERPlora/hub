<script setup lang="ts">
// Online orders → Orders to accept (ONLINE_ORDER-F05): the orders of the tables without an open check, oldest first and
// live, read whole as the QR codes are. «Accept» puts one into its table's check and sends it to the kitchen without
// asking; «Reject» asks first, because it cannot be undone. A deleted table's order can only be rejected.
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
} from '@erplora/ui/components';
import { useCommand } from '@erplora/ui/sdk';
import { AppPage, toastError, toastSuccess, useSession } from '@erplora/ui/shell';
import { computed } from 'vue';

import type { WaitingLineOut, WaitingOrderOut } from '../operations';
import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { useLiveAllRows } from '../../../../base/frontend/lib/live-all-rows';
import { useBusinessMoney } from '../../../../base/frontend/lib/money';
import { useBusinessZone } from '../../../../base/frontend/lib/zone';

const { t, locale } = useBaseI18n();
const session = useSession();
const zone = useBusinessZone();
const money = useBusinessMoney();
const { confirm } = useConfirm();
const canDecide = computed(() => session.can('online_order.change_order'));

const list = useLiveAllRows('online_order.order.list');

function tableOf(row: WaitingOrderOut): string {
  if (row.number === null) return t('online_order.orders.deletedTable');
  if (row.zone_name === null) return t('online_order.orders.table', { number: row.number });
  return t('online_order.orders.tableInZone', { number: row.number, zone: row.zone_name });
}

function lineText(line: WaitingLineOut): string {
  const picks = line.picks.length ? ` (${line.picks.join(', ')})` : '';
  const note = line.notes ? ` «${line.notes}»` : '';
  return `${line.quantity}× ${line.name}${picks}${note}`;
}

const columns = computed<DataTableColumn<WaitingOrderOut>[]>(() => [
  { key: 'table', label: t('online_order.orders.columns.table'), format: (_, row) => tableOf(row) },
  {
    key: 'summary',
    label: t('online_order.orders.columns.summary'),
    priority: 'high',
    format: (_, row) => row.lines.map(lineText).join(' · '),
  },
  { key: 'total', label: t('online_order.orders.columns.total'), format: (_, row) => formatMoney(row.total, locale.value, money.value) },
  {
    key: 'created_at',
    label: t('online_order.orders.columns.createdAt'),
    priority: 'low',
    format: (_, row) => formatDateTime(row.created_at, locale.value, { timeZone: zone.value }),
  },
]);

const actions = computed<DataTableAction<WaitingOrderOut>[]>(() =>
  canDecide.value
    ? [
        {
          id: 'accept',
          label: t('online_order.orders.actions.accept'),
          icon: 'ion:checkmark-outline',
          color: 'success',
          pinned: true,
          hidden: (row) => row.number === null,
        },
        { id: 'reject', label: t('online_order.orders.actions.reject'), icon: 'ion:close-outline', color: 'danger' },
      ]
    : [],
);

const acceptance = useCommand('online_order.order.accept');
const rejection = useCommand('online_order.order.reject');
const failure = (error: unknown) => (error instanceof Error && error.message ? error.message : t('online_order.orders.failed'));

async function decide(row: WaitingOrderOut, accepting: boolean): Promise<void> {
  const number = row.number ?? '';
  if (!accepting) {
    const yes = await confirm({
      title: t('online_order.orders.reject.title', { number }),
      message: t('online_order.orders.reject.message'),
      confirmLabel: t('online_order.orders.reject.confirm'),
      tone: 'danger',
    });
    if (!yes) return;
  }
  try {
    await (accepting ? acceptance : rejection).run({ id: row.id });
  } catch (error) {
    toastError(failure(error));
    return;
  }
  toastSuccess(t(accepting ? 'online_order.orders.accepted' : 'online_order.orders.rejected', { number }));
}

function onAction({ actionId, row }: DataTableActionEvent<WaitingOrderOut>): void {
  void decide(row, actionId === 'accept');
}
</script>

<template>
  <AppPage
    :title="$t('online_order.orders.title')"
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
      :views="['table', 'cards']"
      :card-title="tableOf"
      :card-icon="() => 'receipt-outline'"
      :entity-label="{ one: $t('online_order.orders.entity.one'), many: $t('online_order.orders.entity.many') }"
      :loading="list.status.value === 'loading'"
      :error="list.status.value === 'error' ? (list.error.value?.message ?? $t('online_order.orders.loadError')) : undefined"
      :labels="{ loadError: $t('online_order.orders.loadError'), retry: $t('online_order.orders.retry') }"
      @action="onAction"
      @retry="list.refresh()"
    >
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
