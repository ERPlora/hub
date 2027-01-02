<script setup lang="ts">
// Online booking → Bookings (WORKBOOK «Reservas»; ONLINE_BOOKING-F02 to F06, F08): the live
// `online_booking.booking.list` (the diary's appointments booked online) in a server-side DataTable — Customer
// with her phone, No., Service, Professional, Date, Time, Status and Booked —, the newest first, search,
// column filters, 50 a page. Per row Confirm, Complete, No-show, Cancel (its dialog, with a
// reason) and Delete (its confirmation, only for who may delete), greyed out when the state does not allow
// them (the diary's rules, `lib/actions.ts`). What changes comes back through the stream, and a toast says it.
import {
  ConfirmDialog,
  DataTable,
  type DataTableAction,
  type DataTableColumn,
  type DataTableFilters,
  EmptyState,
  StatusPill,
  useLiveList,
  useServerTable,
} from '@erplora/ui/components';
import { useCommand } from '@erplora/ui/sdk';
import { AppPage, toastError, toastSuccess, useSession } from '@erplora/ui/shell';
import { computed, ref } from 'vue';

import { dayOf, formatShortDate, formatTime, timeOf } from '../../../appointment/frontend/lib/clock';
import { changedText, STATUS_TONE } from '../../../appointment/frontend/lib/states';
import CancelDialog from '../components/CancelDialog.vue';
import PageNotices, { blockingError } from '../components/PageNotices.vue';
import { useLocale, useT } from '../composables/useT';
import { allowed, type InboxAction, inboxActions } from '../lib/actions';
import type { BookingListIn, BookingOut, BookingRow } from '../../../../frontend/generated/operation-types/online_booking';
import { useAppTabs } from '../../../../base/frontend/lib/app-tabs';
import { formatPhone } from '../../../../base/frontend/lib/phone-display';
import { readFailed } from '../../../../base/frontend/lib/live-read';

const tabs = useAppTabs('online_booking');

const STATUSES: readonly BookingRow['status'][] = ['pending', 'confirmed', 'in_progress', 'completed', 'cancelled', 'no_show'];
const ICONS: Record<InboxAction, string> = {
  confirm: 'checkmark-outline',
  complete: 'checkmark-circle-outline',
  no_show: 'person-remove-outline',
  cancel: 'close-circle-outline',
  delete: 'trash-outline',
};
const COLORS: Record<InboxAction, string> = {
  confirm: 'success',
  complete: 'primary',
  no_show: 'medium',
  cancel: 'warning',
  delete: 'danger',
};

const session = useSession();
const t = useT();
const locale = useLocale();

const filters = ref<DataTableFilters>({});

/** The table's filters as the query takes them: a day is its first and last day. */
const query = computed<Partial<BookingListIn>>(() => {
  const { date, status, ...text } = filters.value;
  return {
    ...text,
    ...(date ? { date_from: date, date_to: date } : {}),
    ...(status ? { status: status as BookingRow['status'] } : {}),
  };
});
const table = useServerTable<NonNullable<BookingListIn['sort']>, 'split'>({
  operation: 'online_booking.booking.list',
  sort: '-booked_at',
  sortForm: 'split',
  maxSearch: 100,
  filters: () => query.value,
});

function onFilters(now: DataTableFilters): void {
  filters.value = now;
  table.restart({ narrowed: Object.keys(now).length > 0 });
}

const { data: result, status, pending, error, refresh } = useLiveList(
  'online_booking.booking.list',
  () => table.query.value,
  () => table.windows.value,
);
const blocked = computed(() => blockingError(error.value));

const customer = (row: BookingRow): string => row.customer_name || t('online_booking.bookings.erasedCustomer');
const day = (moment: string): string => formatShortDate(dayOf(moment), locale.value);
const time = (moment: string): string => formatTime(timeOf(moment), locale.value);

/** When it is: its day, which the file writes alone, and its time apart, each in its column. */
const whenColumns = (): DataTableColumn<BookingRow>[] => [
  {
    key: 'start',
    label: t('online_booking.bookings.columns.date'),
    sortable: true,
    priority: 2,
    cellType: 'dateTime',
    format: (_, row) => day(row.start),
    exportKey: 'date',
    filter: { type: 'date', key: 'date' },
  },
  { key: 'time', label: t('online_booking.bookings.columns.time'), priority: 3, format: (_, row) => formatTime(row.time, locale.value) },
];

// The customer's cell paints her phone under her name, which the file writes in a column of its own; its text names the
// booking for its row actions.
const columns = computed<DataTableColumn<BookingRow>[]>(() => [
  {
    key: 'customer_name',
    label: t('online_booking.bookings.columns.customer'),
    sortable: true,
    cell: 'customer',
    format: (_, row) => `${row.number} · ${customer(row)}`,
    exportOptions: [{ value: '', label: t('online_booking.bookings.erasedCustomer') }],
    filter: { type: 'text' },
  },
  { key: 'customer_phone', label: t('online_booking.bookings.columns.phone'), exportOnly: true, format: (_, row) => formatPhone(row.customer_phone ?? '') },
  { key: 'number', label: t('online_booking.bookings.columns.number'), sortable: true, priority: 7, minWidth: '11rem', filter: { type: 'text' } },
  { key: 'service_names', label: t('online_booking.bookings.columns.service'), priority: 5, filter: { type: 'text', key: 'service' } },
  {
    key: 'staff_name',
    label: t('online_booking.bookings.columns.staff'),
    sortable: true,
    priority: 6,
    format: (_, row) => row.staff_name || t('online_booking.bookings.unassigned'),
    exportOptions: [{ value: '', label: t('online_booking.bookings.unassigned') }],
    filter: { type: 'text' },
  },
  ...whenColumns(),
  {
    key: 'status',
    label: t('online_booking.bookings.columns.status'),
    sortable: true,
    priority: 4,
    cell: 'status',
    format: (_, row) => t(`online_booking.bookings.status.${row.status}`),
    filter: { type: 'select', options: STATUSES.map((value) => ({ value, label: t(`online_booking.bookings.status.${value}`) })) },
  },
  {
    key: 'booked_at',
    label: t('online_booking.bookings.columns.bookedAt'),
    sortable: true,
    priority: 8,
    cellType: 'dateTime',
    format: (_, row) => `${day(row.booked_at)} · ${time(row.booked_at)}`,
  },
]);

const actions = computed<DataTableAction<BookingRow>[]>(() =>
  inboxActions((permission) => session.can(permission)).map((id) => ({
    id,
    label: t(`online_booking.bookings.actions.${id}`),
    icon: ICONS[id],
    color: COLORS[id],
    disabled: (row: BookingRow) => !allowed(id, row),
  })),
);

// Row actions
const confirmBooking = useCommand('online_booking.booking.confirm');
const completeBooking = useCommand('online_booking.booking.complete');
const noShowBooking = useCommand('online_booking.booking.no_show');
const deleteBooking = useCommand('online_booking.booking.delete');
const cancelling = ref<BookingRow | null>(null);
const cancelOpen = ref(false);
const deleting = ref<BookingRow | null>(null);
const deleteOpen = ref(false);

const DIRECT = { confirm: confirmBooking, complete: completeBooking, no_show: noShowBooking } as const;

function changed(booking: BookingOut): void {
  toastSuccess(changedText(booking, t), { id: 'ob-bookings-outcome' });
}

async function onAction({ actionId, row }: { actionId: string; row: BookingRow }): Promise<void> {
  if (actionId === 'cancel') {
    cancelling.value = row;
    cancelOpen.value = true;
    return;
  }
  if (actionId === 'delete') {
    deleteBooking.error.value = null;
    deleting.value = row;
    deleteOpen.value = true;
    return;
  }
  const command = DIRECT[actionId as keyof typeof DIRECT];
  if (!command) return;
  try {
    changed(await command.run({ id: row.id }));
  } catch {
    toastError(command.error.value?.message || t('online_booking.bookings.actionError'));
  }
}

async function confirmDelete(): Promise<void> {
  if (!deleting.value) return;
  try {
    await deleteBooking.run({ id: deleting.value.id });
  } catch {
    return; // The dialog says why.
  }
  deleteOpen.value = false;
}
</script>

<template>
  <AppPage
    :title="$t('online_booking.title')"
    content-layout="fill"
    :tabs="tabs"
    :tabs-label="$t('online_booking.tabs.label')"
  >
    <PageNotices
      testid="ob-bookings"
      :status="status"
      :error="error"
    />
    <DataTable
      v-if="!blocked"
      v-model:search="table.search.value"
      testid="ob-bookings"
      fill
      server-side
      :table="table"
      searchable
      row-key="id"
      :filters="filters"
      :rows="result?.rows ?? []"
      :total="result?.total ?? 0"
      :page="table.page.value"
      :page-size="table.pageSize.value"
      :sort="table.sort.value"
      :sort-dir="table.dir.value"
      :entity-label="{ one: $t('online_booking.bookings.entity.one'), many: $t('online_booking.bookings.entity.many') }"
      :loading="pending"
      :error="readFailed(status, error, result !== undefined) && !blocked ? $t('online_booking.bookings.loadError') : undefined"
      :addable="false"
      :actions="actions"
      :search-placeholder="$t(session.can('base.view_customer_contact') ? 'online_booking.bookings.search' : 'online_booking.bookings.searchWithoutContact')"
      :labels="{ loadError: $t('online_booking.bookings.loadError'), retry: $t('online_booking.live.retry') }"
      :columns="columns"
      route-query
      @filters-change="onFilters"
      @page-change="table.goToPage"
      @load-more="table.loadMore"
      @page-size-change="table.setPageSize"
      @sort-change="table.setSort"
      @action="onAction"
      @retry="refresh()"
    >
      <template #customer="{ row }">
        <span class="ob-customer">
          <span
            data-testid="ob-bookings-customer-name"
            :title="customer(row)"
          >{{ customer(row) }}</span>
          <small v-if="row.customer_phone">{{ formatPhone(row.customer_phone) }}</small>
        </span>
      </template>
      <template #status="{ row }">
        <StatusPill
          size="sm"
          :tone="STATUS_TONE[row.status as BookingRow['status']]"
          :label="t(`online_booking.bookings.status.${row.status}`)"
        />
      </template>
      <template #empty>
        <EmptyState
          data-testid="ob-bookings-empty"
          icon="calendar-outline"
          :heading="table.filtered.value ? $t('online_booking.bookings.noMatch') : $t('online_booking.bookings.empty')"
        />
      </template>
    </DataTable>
    <CancelDialog
      v-model:open="cancelOpen"
      :booking="cancelling"
      @cancelled="changed"
    />
    <ConfirmDialog
      v-model:open="deleteOpen"
      testid="ob-bookings-delete"
      tone="danger"
      :title="t('online_booking.bookings.delete.title')"
      :message="deleting ? t('online_booking.bookings.delete.message', { number: deleting.number }) : ''"
      :confirm-label="t('online_booking.bookings.delete.confirm')"
      :cancel-label="t('online_booking.bookings.delete.keep')"
      :pending="deleteBooking.pending.value"
      :error="deleteBooking.error.value"
      @confirm="confirmDelete"
      @cancel="deleteOpen = false"
    />
  </AppPage>
</template>

<style scoped>
.ob-customer {
  display: inline-flex;
  flex-direction: column;
  gap: 2px;
  max-width: 100%;
  min-width: 0;
}
.ob-customer small {
  font-size: 0.75rem;
  opacity: 0.7;
}
</style>
