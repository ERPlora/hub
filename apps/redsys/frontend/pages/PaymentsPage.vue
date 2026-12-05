<script setup lang="ts">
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
} from '@erplora/ui/components';
import { useCommand, useLiveClient } from '@erplora/ui/sdk';
import { AppPage, toastError, toastSuccess, useSession } from '@erplora/ui/shell';
import { computed, shallowRef, watch } from 'vue';

import { useAppTabs } from '../../../../base/frontend/lib/app-tabs';
import { formatMoment } from '../../../../base/frontend/lib/home-dates';
import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { useBusinessMoney } from '../../../../base/frontend/lib/money';
import { useBusinessZone } from '../../../../base/frontend/lib/zone';
import { useServerTable } from '../../../sale/frontend/composables/useServerTable';
import PaymentDetailModal from '../components/PaymentDetailModal.vue';
import PaymentPrintJob from '../components/PaymentPrintJob.vue';
import type { PaymentOut, PaymentRefundOut, PaymentRowOut, PaymentStatus } from '../operations/payments';

const STATUSES: readonly PaymentStatus[] = ['unconfirmed', 'paid', 'not_paid', 'refund_pending', 'refunded', 'partly_refunded', 'test'];
const TONES: Record<PaymentStatus, 'success' | 'info' | 'warning' | 'danger' | 'neutral'> = {
  unconfirmed: 'warning',
  paid: 'success',
  not_paid: 'neutral',
  refund_pending: 'danger',
  refunded: 'info',
  partly_refunded: 'info',
  test: 'warning',
};

type PaymentAction = 'mark-paid' | 'mark-not-paid';
type RefundAction = 'retry' | 'mark-done';

const { t, locale } = useBaseI18n();
const tabs = useAppTabs('redsys');
const session = useSession();
const money = useBusinessMoney();
const zone = useBusinessZone();
const { confirm } = useConfirm();
const canChange = computed(() => session.can('redsys.change_payment'));
const filters = shallowRef<DataTableFilters>({});
const table = useServerTable('redsys.payment.list', {
  maxSearch: 100,
  filters: () => (STATUSES.includes(filters.value.status as PaymentStatus) ? { status: filters.value.status } : {}),
  narrowed: () => STATUSES.includes(filters.value.status as PaymentStatus),
});
const { data: result, status, error, refresh } = table;
const blocked = computed(() => ['app_inactive', 'permission_denied'].includes(error.value?.code ?? ''));
const onlineOrdersOff = computed(
  () =>
    session.can('base.administer_hub') &&
    session.me.value?.apps.some((app) => app.label === 'online_order' && app.state === 'off'),
);

const columns = computed<DataTableColumn<PaymentRowOut>[]>(() => [
  {
    key: 'created_at',
    label: t('redsys.payments.columns.created_at'),
    format: (_, row) => formatMoment(row.created_at, locale.value, { timeZone: zone.value })?.text ?? '—',
  },
  { key: 'title', label: t('redsys.payments.columns.title'), priority: 'high' },
  { key: 'amount', label: t('redsys.payments.columns.amount'), align: 'right', cell: 'amount' },
  { key: 'order_number', label: t('redsys.payments.columns.order_number'), priority: 'low' },
  {
    key: 'status',
    label: t('redsys.payments.columns.status'),
    cell: 'status',
    filter: { type: 'select', options: STATUSES.map((value) => ({ value, label: t(`redsys.payments.status.${value}`) })) },
  },
  {
    key: 'receipt_pending',
    label: t('redsys.payments.columns.receipt'),
    cell: 'receipt',
    format: (_, row) => (!row.sale_id ? '—' : t(row.receipt_pending ? 'redsys.payments.receipt.pending' : 'redsys.payments.receipt.printed')),
  },
]);

const client = useLiveClient();
const refundDetails = shallowRef<Record<string, PaymentOut>>({});
let readingRefunds = 0;
watch(
  () => result.value?.rows,
  async (rows) => {
    const pending = (rows ?? []).filter((row) => row.status === 'refund_pending');
    const reading = ++readingRefunds;
    const found = await Promise.all(
      pending.map(async (row) => {
        try {
          return [row.id, await client.api.call('redsys.payment.get', { id: row.id })] as const;
        } catch {
          return null;
        }
      }),
    );
    if (reading !== readingRefunds) return;
    refundDetails.value = Object.fromEntries(found.filter((entry) => entry !== null));
  },
  { immediate: true },
);

const busyPayments = shallowRef<ReadonlySet<string>>(new Set());
const busyRefunds = shallowRef<ReadonlySet<string>>(new Set());
const printing = shallowRef<string | null>(null);
const selected = shallowRef<string | null>(null);
const markPaid = useCommand('redsys.payment.mark_paid');
const markNotPaid = useCommand('redsys.payment.mark_not_paid');
const retry = useCommand('redsys.refund.retry');
const markDone = useCommand('redsys.refund.mark_done');

function failure(reason: unknown): string {
  return reason instanceof Error && reason.message ? reason.message : t('redsys.payments.actionError');
}

async function decide(row: PaymentRowOut, action: PaymentAction): Promise<void> {
  if (busyPayments.value.has(row.id)) return;
  const yes = await confirm({
    title: t(`redsys.payments.confirm.${action}.title`, { title: row.title }),
    message: t(`redsys.payments.confirm.${action}.message`),
    confirmLabel: t(`redsys.payments.actions.${action}`),
    tone: action === 'mark-not-paid' ? 'danger' : 'warning',
  });
  if (!yes || busyPayments.value.has(row.id)) return;
  busyPayments.value = new Set(busyPayments.value).add(row.id);
  try {
    await (action === 'mark-paid' ? markPaid : markNotPaid).run({ id: row.id });
    toastSuccess(t(`redsys.payments.confirm.${action}.done`, { title: row.title }));
  } catch (reason) {
    toastError(failure(reason));
  } finally {
    const rest = new Set(busyPayments.value);
    rest.delete(row.id);
    busyPayments.value = rest;
  }
}

function singleRefund(row: PaymentRowOut): PaymentRefundOut | null {
  if (row.status !== 'refund_pending') return null;
  const pending = refundDetails.value[row.id]?.refunds.filter((refund) => refund.status !== 'done') ?? [];
  return pending.length === 1 ? pending[0] : null;
}

async function settle(refund: PaymentRefundOut, action: RefundAction): Promise<void> {
  if (busyRefunds.value.has(refund.id)) return;
  if (action === 'mark-done' || !refund.response_code) {
    const yes = await confirm({
      title: t(`redsys.payments.confirm.refund.${action}.title`),
      message: t(`redsys.payments.confirm.refund.${action}.message`),
      confirmLabel: t(`redsys.payments.actions.${action}`),
      tone: 'warning',
    });
    if (!yes) return;
  }
  busyRefunds.value = new Set(busyRefunds.value).add(refund.id);
  try {
    await (action === 'retry' ? retry : markDone).run({ id: refund.id });
    toastSuccess(t(`redsys.payments.confirm.refund.${action}.done`));
  } catch (reason) {
    toastError(failure(reason));
  } finally {
    const rest = new Set(busyRefunds.value);
    rest.delete(refund.id);
    busyRefunds.value = rest;
  }
}

const actions = computed<DataTableAction<PaymentRowOut>[]>(() => [
  { id: 'print', label: t('redsys.payments.actions.print'), icon: 'ion:receipt-outline', pinned: true, hidden: (row) => !row.sale_id, loading: (row) => printing.value === row.id },
  { id: 'mark-paid', label: t('redsys.payments.actions.mark-paid'), icon: 'ion:checkmark-outline', color: 'success', hidden: (row) => !canChange.value || row.status !== 'unconfirmed', loading: (row) => busyPayments.value.has(row.id) },
  { id: 'mark-not-paid', label: t('redsys.payments.actions.mark-not-paid'), icon: 'ion:close-outline', color: 'danger', hidden: (row) => !canChange.value || row.status !== 'unconfirmed', loading: (row) => busyPayments.value.has(row.id) },
  { id: 'retry', label: t('redsys.payments.actions.retry'), icon: 'ion:refresh-outline', showLabel: true, hidden: (row) => !canChange.value || !singleRefund(row), loading: (row) => busyRefunds.value.has(singleRefund(row)?.id ?? '') },
  { id: 'mark-done', label: t('redsys.payments.actions.mark-done'), icon: 'ion:checkmark-done-outline', color: 'success', hidden: (row) => !canChange.value || !singleRefund(row), loading: (row) => busyRefunds.value.has(singleRefund(row)?.id ?? '') },
]);

function onAction({ actionId, row }: DataTableActionEvent<PaymentRowOut>): void {
  if (actionId === 'print') printing.value = row.id;
  else if (actionId === 'mark-paid' || actionId === 'mark-not-paid') void decide(row, actionId);
  else if (actionId === 'retry' || actionId === 'mark-done') {
    const refund = singleRefund(row);
    if (refund) void settle(refund, actionId);
  }
}

function onDetailPayment({ id, action }: { id: string; action: PaymentAction }): void {
  const row = result.value?.rows.find((payment) => payment.id === id);
  if (row) void decide(row, action);
}
</script>

<template>
  <AppPage
    :title="$t('redsys.title')"
    :tabs="tabs"
    :tabs-label="$t('redsys.title')"
    content-layout="fill"
  >
    <InlineFeedback
      v-if="status === 'reconnecting'"
      tone="warning"
      data-testid="redsys-payments-reconnecting"
    >
      {{ $t('redsys.payments.reconnecting') }}
    </InlineFeedback>
    <InlineFeedback
      v-if="onlineOrdersOff"
      tone="info"
      data-testid="redsys-payments-online-order-off"
    >
      {{ $t('redsys.payments.onlineOrderOff') }}
    </InlineFeedback>
    <InlineFeedback
      v-if="blocked"
      tone="warning"
      data-testid="redsys-payments-blocked"
      :heading="$t(error?.code === 'app_inactive' ? 'redsys.payments.inactive' : 'redsys.payments.noPermission')"
    >
      {{ error?.message }}
    </InlineFeedback>
    <DataTable
      v-else
      v-model:search="table.search.value"
      v-model:filters="filters"
      testid="redsys-payments"
      fill
      server-side
      searchable
      filterable
      row-key="id"
      row-clickable
      :rows="result?.rows ?? []"
      :total="result?.total ?? 0"
      :page="table.page.value"
      :page-size="table.pageSize.value"
      :page-size-chooser="false"
      :max-window="100"
      :views="['table', 'cards']"
      :card-title="(row: PaymentRowOut) => row.title"
      :card-icon="() => 'ion:card-outline'"
      :entity-label="{ one: $t('redsys.payments.entity.one'), many: $t('redsys.payments.entity.many') }"
      :loading="status === 'loading'"
      :error="status === 'error' ? (error?.message ?? $t('redsys.payments.loadError')) : undefined"
      :actions="actions"
      :search-placeholder="$t('redsys.payments.search')"
      :labels="{ loading: $t('redsys.payments.loading'), loadError: $t('redsys.payments.loadError'), retry: $t('redsys.payments.retry') }"
      :columns="columns"
      @page-change="table.goToPage"
      @load-more="table.loadMore"
      @page-size-change="table.setPageSize"
      @row-click="selected = $event.id"
      @action="onAction"
      @retry="refresh()"
    >
      <template #amount="{ row }">
        <div>{{ formatMoney(row.amount, locale, money) }}</div>
        <div
          v-if="row.refunded"
          data-testid="redsys-payment-refunded"
        >
          {{ $t('redsys.payments.refunded', { amount: formatMoney(row.refunded, locale, money) }) }}
        </div>
      </template>
      <template #status="{ row }">
        <StatusPill
          :label="$t(`redsys.payments.status.${row.status}`)"
          :tone="TONES[row.status as PaymentStatus]"
          :busy="row.status === 'unconfirmed'"
        />
      </template>
      <template #receipt="{ row }">
        {{ !row.sale_id ? '—' : $t(row.receipt_pending ? 'redsys.payments.receipt.pending' : 'redsys.payments.receipt.printed') }}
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
      v-if="selected"
      :payment-id="selected"
      :open="true"
      :busy-payments="busyPayments"
      :busy-refunds="busyRefunds"
      @update:open="selected = null"
      @print="printing = $event"
      @payment-action="onDetailPayment"
      @refund-action="settle($event.refund, $event.action)"
    />
    <PaymentPrintJob
      v-if="printing"
      :key="printing"
      :payment-id="printing"
      @done="printing = null"
    />
  </AppPage>
</template>
