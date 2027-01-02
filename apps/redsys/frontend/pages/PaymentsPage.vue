<script setup lang="ts">
// Redsys › Online payments: the payments customers made or started from their table's QR, live and newest first, with
// their receipt to print, the unconfirmed ones to decide and the refunds Redsys has not made to settle. Every decision
// asks first; a refund is settled by its own id, read when its button is pressed. A payment open in its window has an
// address of its own.
import {
  DataTable,
  type DataTableAction,
  type DataTableActionEvent,
  type DataTableColumn,
  type DataTableFilters,
  EmptyState,
  formatMoney,
  InlineFeedback,
  StatusPill,
  useConfirm,
  useLiveList,
  useRecordWindow,
  useServerTable,
} from '@erplora/ui/components';
import { useCommand, useLiveClient } from '@erplora/ui/sdk';
import { AppPage, toastError, toastSuccess, useSession } from '@erplora/ui/shell';
import { computed, shallowRef } from 'vue';

import { useAppTabs } from '../../../../base/frontend/lib/app-tabs';
import { formatMoment } from '../../../../base/frontend/lib/home-dates';
import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { useBusinessMoney } from '../../../../base/frontend/lib/money';
import { useWindowMount } from '../../../../base/frontend/lib/window-mount';
import { useBusinessZone } from '../../../../base/frontend/lib/zone';
import ListNotices, { blockingError } from '../../../sale/frontend/components/backoffice/ListNotices.vue';
import PaymentDetailModal from '../components/PaymentDetailModal.vue';
import PaymentPrintJob from '../components/PaymentPrintJob.vue';
import { type Decision, PAYMENT_STATUSES, type Settlement, settles, statusTone } from '../lib/payments';
import type { PaymentListIn, PaymentOut, PaymentRefundOut, PaymentRowOut } from '../../../../frontend/generated/operation-types/redsys';
import { readFailed } from '../../../../base/frontend/lib/live-read';

/** The longest search the list takes (`PaymentListIn.search`). */
const MAX_SEARCH = 100;

const { t, locale } = useBaseI18n();
const tabs = useAppTabs('redsys');
const session = useSession();
const money = useBusinessMoney();
const zone = useBusinessZone();
const client = useLiveClient();
const { confirm } = useConfirm();
const canDecide = computed(() => session.can('redsys.change_payment'));
const onlineOrderOff = computed(
  () =>
    session.can('base.administer_hub') &&
    (session.me.value?.apps ?? []).some((app) => app.label === 'online_order' && app.state === 'off'),
);

const filters = shallowRef<DataTableFilters>({});
const chosenStatus = computed(() => {
  const status = filters.value.status as PaymentOut['status'] | undefined;
  return status && PAYMENT_STATUSES.includes(status) ? status : undefined;
});
const table = useServerTable({
  operation: 'redsys.payment.list',
  sort: '-created_at',
  sortForm: 'split',
  maxSearch: MAX_SEARCH,
  filters: () => (chosenStatus.value ? { status: chosenStatus.value } : {}),
  narrowed: () => chosenStatus.value !== undefined,
});
const { data: result, status, pending, error, refresh } = useLiveList('redsys.payment.list', () => table.query.value as PaymentListIn, () => table.windows.value);
const blocked = computed(() => blockingError(error.value));
const tableError = computed(() => (readFailed(status.value, error.value, result.value !== undefined) ? (error.value?.message ?? t('redsys.payments.loadError')) : undefined));

const amount = (cents: number): string => formatMoney(cents, locale.value, money.value);
const RECEIPTS = ['pending', 'printed'] as const;
const receiptWords = (receipt: (typeof RECEIPTS)[number]): string => t(`redsys.payments.receipt.${receipt}`);

const columns = computed<DataTableColumn<PaymentRowOut>[]>(() => [
  {
    key: 'created_at',
    label: t('redsys.payments.columns.created_at'),
    sortable: true,
    format: (_, row) => formatMoment(row.created_at, locale.value, { timeZone: zone.value })?.text ?? '—',
  },
  { key: 'title', label: t('redsys.payments.columns.title'), priority: 3, sortable: true },
  {
    key: 'amount',
    label: t('redsys.payments.columns.amount'),
    align: 'right',
    priority: 2,
    cellType: 'amount',
    sortable: true,
    format: (_, row) => amount(row.amount),
    secondary: (row) => (row.refunded ? t('redsys.payments.refunded', { amount: amount(row.refunded) }) : undefined),
  },
  // What the amount paints under it, for the download.
  { key: 'refunded', label: t('redsys.payments.columns.refunded'), exportOnly: true },
  { key: 'order_number', label: t('redsys.payments.columns.order_number'), priority: 5, sortable: true },
  {
    key: 'status',
    label: t('redsys.payments.columns.status'),
    priority: 1,
    sortable: true,
    cell: 'status',
    format: (_, row) => t(`redsys.payments.status.${row.status}`),
    filter: { type: 'select', options: PAYMENT_STATUSES.map((value) => ({ value, label: t(`redsys.payments.status.${value}`) })) },
  },
  {
    key: 'receipt',
    label: t('redsys.payments.columns.receipt'),
    priority: 4,
    format: (_, row) => (row.receipt ? receiptWords(row.receipt) : '—'),
    exportOptions: RECEIPTS.map((value) => ({ value, label: receiptWords(value) })),
  },
]);

/** Payments and refunds a decision or a print is running on: their buttons wait. */
const busy = shallowRef<ReadonlySet<string>>(new Set());
const printing = shallowRef<string | null>(null);
/** The payment whose window is open, as its row was when it was touched (the list may move on under it), by its id: the
 *  table keeps it in the address, so a reload or a link opens it. */
const { record, shown: selected, open: detailOpen, show: openDetail } = useRecordWindow<Pick<PaymentRowOut, 'id' | 'title' | 'order_number'>>({
  rows: () => result.value?.rows ?? [],
  read: (id) => client.api.call('redsys.payment.get', { id }),
  readError: () => t('redsys.payments.detailError'),
});
const { mounted: detailMounted, dismissed: detailDismissed } = useWindowMount(detailOpen);
const commands = {
  'mark-paid': useCommand('redsys.payment.mark_paid'),
  'mark-not-paid': useCommand('redsys.payment.mark_not_paid'),
  retry: useCommand('redsys.refund.retry'),
  'mark-done': useCommand('redsys.refund.mark_done'),
};

const failure = (reason: unknown): string =>
  reason instanceof Error && reason.message ? reason.message : t('redsys.payments.actionError');

async function holding(ids: string[], work: () => Promise<void>): Promise<void> {
  if (ids.some((id) => busy.value.has(id))) return;
  busy.value = new Set([...busy.value, ...ids]);
  try {
    await work();
  } catch (reason) {
    toastError(failure(reason));
  } finally {
    busy.value = new Set([...busy.value].filter((id) => !ids.includes(id)));
  }
}

async function decide(payment: Pick<PaymentRowOut, 'id' | 'title' | 'order_number'>, action: Decision): Promise<void> {
  const asked = await confirm({
    title: t(`redsys.payments.confirm.${action}.title`, { title: payment.title }),
    message: t(`redsys.payments.confirm.${action}.message`, { order: payment.order_number }),
    confirmLabel: t(`redsys.payments.actions.${action}`),
    tone: action === 'mark-not-paid' ? 'danger' : 'warning',
  });
  if (!asked) return;
  await holding([payment.id], async () => {
    await commands[action].run({ id: payment.id });
    toastSuccess(t(`redsys.payments.confirm.${action}.done`, { title: payment.title }));
  });
}

/** Retrying a refund Redsys did not answer may give the money back twice, and marking one as returned asks nothing of
 *  Redsys: both ask first. A retry Redsys refused does not. */
async function settle(refund: PaymentRefundOut, action: Settlement, also: string[] = []): Promise<void> {
  if (action === 'mark-done' || !refund.response_code) {
    const asked = await confirm({
      title: t(`redsys.payments.confirm.${action}.title`),
      message: t(`redsys.payments.confirm.${action}.message`),
      confirmLabel: t(`redsys.payments.actions.${action}`),
      tone: 'warning',
    });
    if (!asked) return;
  }
  await holding([refund.id, ...also], async () => {
    await commands[action].run({ id: refund.id });
    toastSuccess(t(`redsys.payments.confirm.${action}.done`));
  });
}

/** From a row: its one refund to settle; with more than one, the detail opens to choose. */
async function settleFromRow(row: PaymentRowOut, action: Settlement): Promise<void> {
  let refunds: PaymentRefundOut[] = [];
  try {
    refunds = (await client.api.call('redsys.payment.get', { id: row.id })).refunds.filter(settles);
  } catch (reason) {
    toastError(failure(reason));
    return;
  }
  if (refunds.length === 1) await settle(refunds[0], action, [row.id]);
  else openDetail(row);
}

const unconfirmed = (row: PaymentRowOut): boolean => canDecide.value && row.status === 'unconfirmed';
const refundPending = (row: PaymentRowOut): boolean => canDecide.value && row.status === 'refund_pending';
const held = (row: PaymentRowOut): boolean => busy.value.has(row.id);

const actions = computed<DataTableAction<PaymentRowOut>[]>(() => [
  {
    id: 'print',
    label: t('redsys.payments.actions.print'),
    icon: 'ion:receipt-outline',
    pinned: true,
    hidden: (row) => !row.sale_id,
    loading: (row) => printing.value === row.id,
  },
  { id: 'mark-paid', label: t('redsys.payments.actions.mark-paid'), icon: 'ion:checkmark-outline', color: 'success', hidden: (row) => !unconfirmed(row), loading: held },
  { id: 'mark-not-paid', label: t('redsys.payments.actions.mark-not-paid'), icon: 'ion:close-outline', color: 'danger', hidden: (row) => !unconfirmed(row), loading: held },
  // No icon says «Retry»: the row writes it.
  { id: 'retry', label: t('redsys.payments.actions.retry'), hidden: (row) => !refundPending(row), loading: held },
  { id: 'mark-done', label: t('redsys.payments.actions.mark-done'), icon: 'ion:checkmark-outline', color: 'success', hidden: (row) => !refundPending(row), loading: held },
]);

function onAction({ actionId, row }: DataTableActionEvent<PaymentRowOut>): void {
  if (actionId === 'print') printing.value ??= row.id;
  else if (actionId === 'mark-paid' || actionId === 'mark-not-paid') void decide(row, actionId);
  else if (actionId === 'retry' || actionId === 'mark-done') void settleFromRow(row, actionId);
}

function decideSelected(action: Decision): void {
  if (selected.value) void decide(selected.value, action);
}
</script>

<template>
  <AppPage
    :title="$t('redsys.title')"
    :tabs="tabs"
    :tabs-label="$t('redsys.title')"
    content-layout="fill"
  >
    <ListNotices
      testid="redsys-payments"
      :status="status"
      :error="error"
    />
    <InlineFeedback
      v-if="onlineOrderOff"
      tone="info"
      data-testid="redsys-payments-online-order-off"
    >
      {{ $t('redsys.payments.onlineOrderOff') }}
    </InlineFeedback>
    <DataTable
      v-if="!blocked"
      v-model:search="table.search.value"
      v-model:filters="filters"
      v-model:record="record"
      testid="redsys-payments"
      fill
      server-side
      :table="table"
      searchable
      row-key="id"
      row-clickable
      :rows="result?.rows ?? []"
      :total="result?.total ?? 0"
      :page="table.page.value"
      :page-size="table.pageSize.value"
      :page-size-chooser="false"
      :sort="table.sort.value"
      :sort-dir="table.dir.value"
      :entity-label="{ one: $t('redsys.payments.entity.one'), many: $t('redsys.payments.entity.many') }"
      :loading="pending"
      :error="tableError"
      :actions="actions"
      :search-placeholder="$t('redsys.payments.search')"
      :labels="{ loading: $t('redsys.payments.loading'), loadError: $t('redsys.payments.loadError'), retry: $t('redsys.payments.retry') }"
      :columns="columns"
      route-query
      @page-change="table.goToPage"
      @load-more="table.loadMore"
      @page-size-change="table.setPageSize"
      @sort-change="table.setSort"
      @row-click="openDetail"
      @action="onAction"
      @retry="refresh()"
    >
      <template #status="{ row }">
        <StatusPill
          size="sm"
          :label="$t(`redsys.payments.status.${row.status}`)"
          :tone="statusTone(row.status)"
          :busy="row.status === 'unconfirmed'"
        />
      </template>
      <template #empty>
        <EmptyState
          data-testid="redsys-payments-empty"
          icon="ion:card-outline"
          :heading="$t(table.filtered.value ? 'redsys.payments.noResults' : 'redsys.payments.empty')"
          :message="table.filtered.value ? undefined : $t('redsys.payments.emptyMessage')"
        />
      </template>
    </DataTable>
    <PaymentDetailModal
      v-if="detailMounted && selected"
      v-model:open="detailOpen"
      :payment-id="selected.id"
      :busy="busy"
      @print="printing ??= selected.id"
      @decide="decideSelected"
      @settle="settle($event.refund, $event.action)"
      @did-dismiss="detailDismissed"
    />
    <PaymentPrintJob
      v-if="printing"
      :key="printing"
      :payment-id="printing"
      @done="printing = null"
    />
  </AppPage>
</template>
