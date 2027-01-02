<script setup lang="ts">
// Kitchen → Tickets (WORKBOOK «Pantallas · Comandas»; KITCHEN-F21 to F23): every ticket, live
// (`kitchen.ticket.list`), newest first, 50 a page. Ticket («#0013 Table 9»), Type, Priority, Status, Dishes, Total
// and Sent; «Search ticket or destination…», filters by type, priority and
// status. Row actions, icon only, only for whoever may and only when the status allows:
// Fire, Ready, Served, Recall, Reprint and Cancel (in «⋮», asks first with an optional reason). A row opens
// its detail, at an address of its own that the table keeps; «New ticket» opens the form (its type starts at the settings' default).
import {
  ConfirmDialog,
  DataTable,
  type DataTableAction,
  type DataTableColumn,
  type DataTableFilters,
  EmptyState,
  useLiveList,
  useRecordWindow,
  useServerTable,
} from '@erplora/ui/components';
import { type ApiError, useCommand, useLive, useLiveClient } from '@erplora/ui/sdk';
import { AppPage, toastError, useSession } from '@erplora/ui/shell';
import { IonInput } from '@ionic/vue';
import { computed, ref } from 'vue';

import { sayQueued } from '../../../../base/frontend/lib/print-queued';
import { useUnsavedFormOnOpen } from '../../../../base/frontend/lib/unsaved-changes';

import PageNotices, { blockingError } from '../components/PageNotices.vue';
import TicketDetailModal from '../components/TicketDetailModal.vue';
import TicketFormModal from '../components/TicketFormModal.vue';
import { useLocale, useT } from '../composables/useT';
import { formatDateTime, formatMoney, useBusinessMoney } from '../lib/format';
import type { TicketListIn, TicketRowOut } from '../../../../frontend/generated/operation-types/kitchen';
import { useAppTabs } from '../../../../base/frontend/lib/app-tabs';
import { useWindowMount } from '../../../../base/frontend/lib/window-mount';
import { readFailed } from '../../../../base/frontend/lib/live-read';

const tabs = useAppTabs('kitchen');

const STATUSES: readonly TicketRowOut['status'][] = ['pending', 'preparing', 'ready', 'served', 'cancelled'];
const TYPES: readonly TicketRowOut['order_type'][] = ['dine_in', 'takeaway', 'delivery'];
const PRIORITIES: readonly TicketRowOut['priority'][] = ['normal', 'rush', 'vip'];
const COOKING: readonly TicketRowOut['status'][] = ['pending', 'preparing'];
const ON_THE_LINE: readonly TicketRowOut['status'][] = ['pending', 'preparing', 'ready'];

const session = useSession();
const t = useT();
const locale = useLocale();
const canAdd = computed(() => session.can('kitchen.add_ticket'));
const canChange = computed(() => session.can('kitchen.change_ticket'));
const canServe = computed(() => session.can('kitchen.complete_ticket'));
const canCancel = computed(() => session.can('kitchen.cancel_ticket'));

const { data: settings } = useLive('kitchen.settings.get', {});
const timezone = computed(() => settings.value?.timezone ?? 'Europe/Madrid');
// The Total in the business's currency (its country's, with the server's decimals); a dash until it answers.
const money = useBusinessMoney();

const filters = ref<DataTableFilters>({});
const query = computed<Partial<TicketListIn>>(() => {
  const f = filters.value;
  return {
    ...(f.status ? { status: f.status as TicketRowOut['status'] } : {}),
    ...(f.order_type ? { order_type: f.order_type as TicketRowOut['order_type'] } : {}),
    ...(f.priority ? { priority: f.priority as TicketRowOut['priority'] } : {}),
  };
});
const table = useServerTable<NonNullable<TicketListIn['sort']>>({ operation: 'kitchen.ticket.list', sort: '-received_at', filters: () => query.value });

function onFilters(now: DataTableFilters): void {
  filters.value = now;
  table.restart({ narrowed: Object.keys(now).length > 0 });
}

const { data: result, status, pending, error, refresh } = useLiveList('kitchen.ticket.list', () => table.query.value, () => table.windows.value);
const blocked = computed(() => blockingError(error.value));

const options = (values: readonly string[], prefix: string) => values.map((value) => ({ value, label: t(`${prefix}.${value}`) }));

const columns = computed<DataTableColumn<TicketRowOut>[]>(() => [
  {
    key: 'number',
    label: t('kitchen.tickets.columns.number'),
    sortable: true,
    exportKey: 'short_number',
    format: (_, r) => `#${r.short_number} ${r.label}`.trim(),
  },
  { key: 'label', label: t('kitchen.tickets.columns.label'), exportOnly: true },
  {
    key: 'order_type',
    label: t('kitchen.tickets.columns.type'),
    priority: 6,
    format: (_, r) => t(`kitchen.orderType.${r.order_type}`),
    filter: { type: 'select', options: options(TYPES, 'kitchen.orderType') },
  },
  {
    key: 'priority',
    label: t('kitchen.tickets.columns.priority'),
    priority: 3,
    format: (_, r) => t(`kitchen.priority.${r.priority}`),
    filter: { type: 'select', options: options(PRIORITIES, 'kitchen.priority') },
  },
  {
    key: 'status',
    label: t('kitchen.tickets.columns.status'),
    sortable: true,
    priority: 1,
    minWidth: '7.5rem',
    format: (_, r) => t(`kitchen.status.${r.status}`),
    filter: { type: 'select', options: options(STATUSES, 'kitchen.status') },
  },
  { key: 'items_count', label: t('kitchen.tickets.columns.items'), align: 'right', priority: 5, format: (_, r) => t('kitchen.card.menuDishes', { n: r.items_count }) },
  {
    key: 'total',
    label: t('kitchen.tickets.columns.total'),
    sortable: true,
    align: 'right',
    priority: 4,
    format: (_, r) => formatMoney(r.total, locale.value, money.value),
  },
  {
    key: 'received_at',
    label: t('kitchen.tickets.columns.received'),
    sortable: true,
    priority: 2,
    // «12/6/26, 4:40 PM» whole.
    minWidth: '9.5rem',
    format: (_, r) => formatDateTime(r.received_at, locale.value, timezone.value),
  },
]);

const actions = computed<DataTableAction<TicketRowOut>[]>(() => [
  { id: 'detail', label: t('kitchen.tickets.actions.detail'), icon: 'information-circle-outline' },
  ...(canChange.value
    ? [
        { id: 'start', label: t('kitchen.tickets.actions.start'), icon: 'chevron-forward-outline', hidden: (r: TicketRowOut) => r.status !== 'pending' },
        { id: 'ready', label: t('kitchen.tickets.actions.ready'), icon: 'checkmark-circle-outline', color: 'success', hidden: (r: TicketRowOut) => !COOKING.includes(r.status) },
      ]
    : []),
  ...(canServe.value ? [{ id: 'serve', label: t('kitchen.tickets.actions.serve'), icon: 'checkmark-outline', color: 'success', hidden: (r: TicketRowOut) => r.status !== 'ready' }] : []),
  ...(canChange.value
    ? [
        { id: 'recall', label: t('kitchen.tickets.actions.recall'), icon: 'arrow-undo-outline', hidden: (r: TicketRowOut) => r.status !== 'ready' },
        { id: 'reprint', label: t('kitchen.tickets.actions.reprint'), icon: 'receipt-outline', menuOnly: true, hidden: (r: TicketRowOut) => r.status === 'cancelled' },
      ]
    : []),
  ...(canCancel.value
    ? [
        {
          id: 'cancel',
          label: t('kitchen.tickets.actions.cancel'),
          icon: 'close-circle-outline',
          color: 'danger',
          menuOnly: true,
          hidden: (r: TicketRowOut) => !ON_THE_LINE.includes(r.status),
        },
      ]
    : []),
]);

const start = useCommand('kitchen.ticket.start');
const ready = useCommand('kitchen.ticket.ready');
const serve = useCommand('kitchen.ticket.serve');
const recall = useCommand('kitchen.ticket.recall');
const reprint = useCommand('kitchen.ticket.reprint');
const cancel = useCommand('kitchen.ticket.cancel');
const STEPS = { start, ready, serve, recall } as const;

const client = useLiveClient();
/** The ticket whose detail is open, by its id: the table keeps it in the address, so a reload or a link opens it. */
const { record, shown, open: detailOpen, show: openDetail } = useRecordWindow<{ id: string }>({
  rows: () => result.value?.rows ?? [],
  read: (id) => client.api.call('kitchen.ticket.get', { ticket_id: id }),
  readError: () => t('kitchen.detail.loadError'),
});
const { mounted: detailMounted, dismissed: detailDismissed } = useWindowMount(detailOpen);

const target = ref<TicketRowOut | null>(null);
const formOpen = ref(false);
const cancelOpen = ref(false);
const reason = ref('');
// A typed reason is unsaved: Android's Back asks before dropping it (hub#1046, BASE-F05).
const canDismiss = useUnsavedFormOnOpen('kitchen-tickets-cancel', reason, cancelOpen);

async function step(run: () => Promise<unknown>): Promise<void> {
  try {
    await run();
  } catch (refused) {
    toastError((refused as ApiError)?.message || t('kitchen.tickets.actionError'));
  }
}

function onAction({ actionId, row }: { actionId: string; row: TicketRowOut }): void {
  target.value = row;
  if (actionId === 'detail') openDetail(row);
  else if (actionId === 'cancel') {
    cancel.error.value = null;
    reason.value = '';
    cancelOpen.value = true;
  } else if (actionId === 'reprint') {
    void step(async () => {
      sayQueued(await reprint.run({ ticket_id: row.id }), t);
    });
  } else if (actionId in STEPS) {
    void step(() => STEPS[actionId as keyof typeof STEPS].run({ ticket_id: row.id }));
  }
}

async function confirmCancel(): Promise<void> {
  if (!target.value) return;
  try {
    await cancel.run({ ticket_id: target.value.id, reason: reason.value.trim() });
  } catch {
    return; // The dialog says why.
  }
  cancelOpen.value = false;
}
</script>

<template>
  <AppPage
    :title="$t('kitchen.title')"
    content-layout="fill"
    :tabs="tabs"
    :tabs-label="$t('kitchen.tabs.label')"
  >
    <PageNotices
      testid="kitchen-tickets"
      :status="status"
      :error="error"
    />
    <DataTable
      v-if="!blocked"
      v-model:search="table.search.value"
      v-model:record="record"
      testid="kitchen-tickets"
      fill
      server-side
      :table="table"
      searchable
      row-clickable
      :filters="filters"
      :rows="result?.rows ?? []"
      :total="result?.total ?? 0"
      :page="table.page.value"
      :page-size="table.pageSize.value"
      :sort="table.sort.value"
      :sort-dir="table.dir.value"
      :entity-label="{ one: $t('kitchen.tickets.entity.one'), many: $t('kitchen.tickets.entity.many') }"
      :loading="pending"
      :error="readFailed(status, error, result !== undefined) && !blocked ? $t('kitchen.tickets.loadError') : undefined"
      :actions="actions"
      :primary-action="canAdd ? { label: $t('kitchen.tickets.new'), icon: 'add-outline' } : undefined"
      :search-placeholder="$t('kitchen.tickets.search')"
      :labels="{ loadError: $t('kitchen.tickets.loadError'), retry: $t('kitchen.live.retry') }"
      :columns="columns"
      route-query
      @filters-change="onFilters"
      @page-change="table.goToPage"
      @load-more="table.loadMore"
      @page-size-change="table.setPageSize"
      @sort-change="table.setSort"
      @action="onAction"
      @row-click="openDetail"
      @primary-action="formOpen = true"
      @retry="refresh()"
    >
      <template #empty>
        <EmptyState
          data-testid="kitchen-tickets-empty"
          icon="ticket-outline"
          :heading="table.filtered.value ? $t('kitchen.noResults') : $t('kitchen.tickets.empty')"
          :message="table.filtered.value ? $t('kitchen.noResultsMessage') : undefined"
        />
      </template>
    </DataTable>
    <TicketDetailModal
      v-if="detailMounted && shown"
      v-model:open="detailOpen"
      :ticket-id="shown.id"
      :timezone="timezone"
      @did-dismiss="detailDismissed"
    />
    <TicketFormModal
      v-model:open="formOpen"
      :default-type="settings?.default_order_type ?? 'dine_in'"
      @saved="table.goToPage(0)"
    />
    <ConfirmDialog
      v-model:open="cancelOpen"
      :can-dismiss="canDismiss"
      testid="kitchen-tickets-cancel"
      tone="danger"
      :title="t('kitchen.tickets.cancelDialog.title', { number: target?.number ?? '' })"
      :confirm-label="t('kitchen.tickets.cancelDialog.confirm')"
      :cancel-label="t('kitchen.close')"
      :pending="cancel.pending.value"
      :error="cancel.error.value"
      @confirm="confirmCancel"
      @cancel="cancelOpen = false"
    >
      <p>{{ t('kitchen.tickets.cancelDialog.message') }}</p>
      <ion-input
        data-testid="kitchen-tickets-cancel-reason"
        :value="reason"
        :label="t('kitchen.tickets.cancelDialog.reason')"
        label-placement="floating"
        fill="outline"
        mode="md"
        :maxlength="255"
        @ion-input="reason = String($event.detail.value ?? '')"
      />
    </ConfirmDialog>
  </AppPage>
</template>
