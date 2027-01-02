<script setup lang="ts">
// Reservations → Reservations (WORKBOOK «Pantallas · Reservas»; RESERVATION-F05 to F12, F20, F23): the book
// of a day on the business's clock (its zone comes with the settings). The day bar (DayBar) gives the day
// and its figures (`reservation.availability.day`, live); the list follows the live
// `reservation.reservation.list` of that day by time — or, searching a guest's name (and phone or email, for
// whoever sees them), the whole book in calendar order (the old module's rule). Columns Guest, Date, Time, Phone
// (lib/guestContact), Party, Table and Status (a cancelled one says why next to it, F09 and F13), filters by time,
// guest, phone, party and status, 50 a page. «New reservation» and a
// row open the booking panel, a reservation at an address of its own that the table keeps; per row Confirm, Seat (it seats the table and opens its check), Complete,
// Cancel and No-show (asking first), Edit and Delete (the owner and the admin), as its status allows.
import {
  DataTable,
  type DataTableAction,
  type DataTableColumn,
  type DataTableFilterField,
  type DataTableFilters,
  EmptyState,
  StatusPill,
  useLiveList,
  useRecordWindow,
  useServerTable,
} from '@erplora/ui/components';
import { useCommand, useLive, useLiveClient } from '@erplora/ui/sdk';
import { AppPage, toastError, toastSuccess, useSession } from '@erplora/ui/shell';
import { IonButton, IonNote } from '@ionic/vue';
import { computed, ref, shallowRef, watch } from 'vue';

import DayBar from '../components/DayBar.vue';
import PageNotices, { blockingError } from '../components/PageNotices.vue';
import ReservationFormModal from '../components/ReservationFormModal.vue';
import StepDialog, { type StepKind } from '../components/StepDialog.vue';
import { useLocale, useT } from '../composables/useT';
import { sayRowChanged } from '../../../../base/frontend/lib/row-changed';
import { listLink } from '../../../../base/frontend/lib/list-link';
import { useWallNow } from '../../../../base/frontend/lib/zone';
import { formatShortDate, formatTime } from '../lib/clock';
import { CUSTOMER_CONTACT, phoneColumns } from '../lib/guestContact';
import { allows, cancellationNote, type RowAction, shortNote, statusTone, UNCONFIRMED } from '../lib/states';
import type { ReservationListIn, ReservationOut } from '../../../../frontend/generated/operation-types/reservation';
import { useAddressDay } from '../../../../base/frontend/lib/address-choice';
import { useAppTabs } from '../../../../base/frontend/lib/app-tabs';
import { wholeFilter, wholeFilterErrors } from '../../../../base/frontend/lib/whole-filters';
import { readFailed } from '../../../../base/frontend/lib/live-read';

const tabs = useAppTabs('reservation');

/** The zone until the settings say the business's. */
const FALLBACK_ZONE = 'Europe/Madrid';
const STATUSES: readonly ReservationOut['status'][] = ['pending', 'confirmed', 'seated', 'completed', 'cancelled', 'no_show'];

const session = useSession();
const t = useT();
const locale = useLocale();
const canAdd = computed(() => session.can('reservation.add_reservation'));
const canChange = computed(() => session.can('reservation.change_reservation'));
const canDelete = computed(() => session.can('reservation.delete_reservation'));
const seesContact = computed(() => session.can(CUSTOMER_CONTACT));

const { data: settings } = useLive('reservation.settings.get', {});
const zone = computed(() => settings.value?.timezone ?? FALLBACK_ZONE);
const wall = useWallNow(() => zone.value);
const today = wall.today;
const now = computed(() => wall.now.value.slice(11, 16));

/** The day of the book, in the address; today on the business's clock to begin with. */
const day = useAddressDay('date', () => today.value);
function setDay(value: string): void {
  day.value = value;
}

const figures = useLive('reservation.availability.day', () => ({ date: day.value }));
const figuresFailed = computed(() => (readFailed(figures.status.value, figures.error.value, figures.data.value !== undefined) ? (figures.error.value?.message ?? 'error') : null));

const table = useServerTable<NonNullable<ReservationListIn['sort']>>({ sort: 'starts_at' });
// Another day starts from the first page, once the address says it, so the table writes over it.
watch(day, () => table.goToPage(0));
const filters = ref<DataTableFilters>({});
/** Under an end of a whole-number filter that holds none, what it cannot be read as (it is not asked for). */
const filterErrors = computed(() => wholeFilterErrors(filters.value, ['party_size_from', 'party_size_to'], t));
const searching = computed(() => table.search.value.trim() !== '');
const query = computed(() => {
  const f = filters.value;
  const from = wholeFilter(f.party_size_from);
  const to = wholeFilter(f.party_size_to);
  return {
    // A search looks through the whole book: the guest who booked next Friday is found from today.
    ...(searching.value ? {} : { date_from: day.value, date_to: day.value }),
    ...(f.status ? { status: f.status as ReservationOut['status'] } : {}),
    ...(f.guest_name ? { guest_name: f.guest_name } : {}),
    ...(f.guest_phone ? { guest_phone: f.guest_phone } : {}),
    ...(f.time ? { time: f.time } : {}),
    ...(from ? { party_size_from: from } : {}),
    ...(to ? { party_size_to: to } : {}),
  };
});

function onFilters(next: DataTableFilters): void {
  filters.value = next;
  table.restart({ narrowed: Object.keys(next).length > 0 });
}

function clearQuery(): void {
  table.search.value = '';
  filters.value = {};
  table.restart({ narrowed: false });
}

/** What the list reads, but its page: the day, unless a search looks through the whole book. */
const listParams = () => ({ ...query.value, ...table.query.value });
const tableLink = listLink('reservation.reservation.list', listParams);
const { data: result, status, pending, error, refresh } = useLiveList('reservation.reservation.list', listParams, () => table.windows.value);
const blocked = computed(() => blockingError(error.value));

const guestOf = (row: ReservationOut): string => row.guest_name || t('reservation.erasedCustomer');

const columns = computed<DataTableColumn<ReservationOut>[]>(() => [
  { key: 'guest_name', label: t('reservation.list.columns.guest'), sortable: true, cell: 'guest', format: (_, row) => guestOf(row), exportOptions: [{ value: '', label: t('reservation.erasedCustomer') }], filter: { type: 'text' } },
  { key: 'date', label: t('reservation.list.columns.date'), priority: 5, format: (_, row) => formatShortDate(row.date, locale.value) },
  {
    key: 'time',
    label: t('reservation.list.columns.time'),
    sortable: true,
    priority: 1,
    format: (_, row) => formatTime(row.time, locale.value),
    filter: { type: 'text' },
  },
  ...phoneColumns<ReservationOut>(seesContact.value, t('reservation.list.columns.phone')),
  {
    key: 'party_size',
    label: t('reservation.list.columns.party'),
    sortable: true,
    align: 'right',
    priority: 3,
    format: (_, row) => String(row.party_size),
    filter: { type: 'range', step: 1 },
  },
  { key: 'table', label: t('reservation.list.columns.table'), sortable: true, priority: 4, exportKey: 'table_label', format: (_, row) => row.table_label || '—' },
  {
    key: 'status',
    label: t('reservation.list.columns.status'),
    sortable: true,
    priority: 2,
    cell: 'status',
    filter: { type: 'select', options: STATUSES.map((value) => ({ value, label: t(`reservation.status.${value}`) })) },
  },
  // The reason the status cell paints under a cancelled one; the book's own release, in its words.
  {
    key: 'cancellation_reason',
    label: t('reservation.list.columns.cancellationReason'),
    exportOnly: true,
    exportOptions: [{ value: UNCONFIRMED, label: t('reservation.list.unconfirmed') }],
  },
  {
    key: 'source',
    label: t('reservation.list.columns.source'),
    hidden: true,
    exportKey: 'source_label',
    format: (_, row) => t(`reservation.source.${row.source}`),
  },
]);

const ACTIONS: ReadonlyArray<{ id: RowAction; key: string; icon: string; color?: string }> = [
  { id: 'confirm', key: 'confirm', icon: 'checkmark-outline', color: 'primary' },
  { id: 'seat', key: 'seat', icon: 'people-outline', color: 'success' },
  { id: 'complete', key: 'complete', icon: 'checkmark-circle-outline', color: 'medium' },
  { id: 'cancel', key: 'cancel', icon: 'close-outline', color: 'danger' },
  { id: 'no_show', key: 'noShow', icon: 'ban-outline', color: 'danger' },
  { id: 'edit', key: 'edit', icon: 'create-outline' },
  { id: 'delete', key: 'delete', icon: 'trash-outline', color: 'danger' },
];

/** The day of the book, picked above the table. */
const screenFilters = computed<DataTableFilterField[]>(() => [{ key: 'date', type: 'daterange', label: t('reservation.list.columns.date') }]);

const actions = computed<DataTableAction<ReservationOut>[]>(() =>
  ACTIONS.filter((action) => (action.id === 'delete' ? canDelete.value : canChange.value)).map((action) => ({
    id: action.id,
    label: t(`reservation.actions.${action.key}`),
    icon: action.icon,
    color: action.color,
    hidden: (row: ReservationOut) => !allows(action.id, row.status),
  })),
);

// The booking panel, at the reservation's own address, and the steps that ask first
const client = useLiveClient();
const { record, shown: editing, open: formOpen, show: openForm, create } = useRecordWindow<ReservationOut>({
  rows: () => result.value?.rows ?? [],
  read: (id) => client.api.call('reservation.reservation.get', { id }),
  readError: () => t('reservation.list.loadError'),
  allowed: () => canChange.value,
});
const stepOpen = ref(false);
const stepKind = ref<StepKind>('cancel');
const stepRow = shallowRef<ReservationOut | null>(null);

const confirmCommand = useCommand('reservation.reservation.confirm');
const seatCommand = useCommand('reservation.reservation.seat');
const completeCommand = useCommand('reservation.reservation.complete');

async function quickStep(action: 'confirm' | 'seat' | 'complete', row: ReservationOut): Promise<void> {
  try {
    if (action !== 'seat') {
      const done = await (action === 'confirm' ? confirmCommand : completeCommand).run({ id: row.id });
      sayRowChanged(guestOf(done), t(`reservation.status.${done.status}`), t);
    } else {
      const done = await seatCommand.run({ id: row.id });
      toastSuccess(
        done.check_open
          ? t('reservation.outcome.seated', { guest: guestOf(done), table: done.table_label })
          : t('reservation.outcome.seatedNoTable', { guest: guestOf(done) }),
      );
    }
  } catch (caught) {
    toastError((caught as Error)?.message || t('reservation.actions.failed'));
  }
}

function onAction({ actionId, row }: { actionId: string; row: ReservationOut }): void {
  if (actionId === 'edit') return openForm(row);
  if (actionId === 'confirm' || actionId === 'seat' || actionId === 'complete') {
    void quickStep(actionId, row);
    return;
  }
  if (actionId === 'cancel' || actionId === 'no_show' || actionId === 'delete') {
    stepKind.value = actionId;
    stepRow.value = row;
    stepOpen.value = true;
  }
}
</script>

<template>
  <AppPage
    :title="$t('reservation.title')"
    content-layout="fill"
    :tabs="tabs"
    :tabs-label="$t('reservation.tabs.label')"
  >
    <DayBar
      :day="day"
      :today="today"
      :now="now"
      :figures="figures.data.value"
      :failed="figuresFailed"
      @update:day="setDay"
    />
    <PageNotices
      testid="reservation-list"
      :status="status"
      :error="error"
    />
    <DataTable
      v-if="!blocked"
      v-model:search="table.search.value"
      v-model:record="record"
      testid="reservation-list"
      server-side
      :table="tableLink"
      :screen-filters="screenFilters"
      searchable
      fill
      :filters="filters"
      :rows="result?.rows ?? []"
      :total="result?.total ?? 0"
      :page="table.page.value"
      :page-size="table.pageSize.value"
      :sort="table.sort.value"
      :sort-dir="table.dir.value"
      :entity-label="{ one: $t('reservation.list.entity.one'), many: $t('reservation.list.entity.many') }"
      :loading="pending"
      :error="readFailed(status, error, result !== undefined) && !blocked ? $t('reservation.list.loadError') : undefined"
      :filter-errors="filterErrors"
      :addable="canAdd"
      :row-clickable="canChange"
      :actions="actions"
      :search-placeholder="$t(seesContact ? 'reservation.list.search' : 'reservation.searchGuest')"
      :labels="{ add: $t('reservation.list.new'), loadError: $t('reservation.list.loadError'), retry: $t('reservation.retry') }"
      :columns="columns"
      route-query
      @filters-change="onFilters"
      @page-change="table.goToPage"
      @load-more="table.loadMore"
      @page-size-change="table.setPageSize"
      @sort-change="table.setSort"
      @row-click="(row: ReservationOut) => canChange && openForm(row)"
      @add="create()"
      @action="onAction"
      @retry="refresh()"
    >
      <template #guest="{ row }">
        <span :class="{ 'reservation-list__erased': !row.guest_name }">{{ guestOf(row) }}</span>
      </template>
      <template #status="{ row }">
        <!-- One box (not a span: the cell cuts its spans to one line), so a cancelled one's reason runs on after the
             pill, a space apart, and wraps under it. -->
        <div>
          <StatusPill
            size="sm"
            :tone="statusTone(row.status)"
            :label="$t(`reservation.status.${row.status}`)"
          />
          {{ ' ' }}<ion-note
            v-if="cancellationNote(row, t)"
            data-testid="reservation-list-reason"
            :title="cancellationNote(row, t)"
          >
            {{ shortNote(cancellationNote(row, t)) }}
          </ion-note>
        </div>
      </template>
      <template #empty>
        <EmptyState
          v-if="table.filtered.value"
          data-testid="reservation-list-no-results"
          icon="search-outline"
          :heading="$t('reservation.list.noResultsTitle')"
          :message="$t('reservation.list.noResultsBody')"
        >
          <template #action>
            <ion-button
              size="small"
              fill="clear"
              data-testid="reservation-list-clear"
              @click="clearQuery"
            >
              {{ $t('reservation.list.clearFilters') }}
            </ion-button>
          </template>
        </EmptyState>
        <EmptyState
          v-else
          data-testid="reservation-list-empty"
          icon="calendar-outline"
          :heading="$t('reservation.list.emptyTitle')"
          :message="$t('reservation.list.emptyBody')"
        >
          <p class="reservation-list__hint">
            {{ $t('reservation.list.emptyHint') }}
          </p>
          <template
            v-if="canAdd"
            #action
          >
            <ion-button
              size="small"
              data-testid="reservation-list-empty-new"
              @click="create()"
            >
              {{ $t('reservation.list.new') }}
            </ion-button>
          </template>
        </EmptyState>
      </template>
    </DataTable>
    <ReservationFormModal
      v-model:open="formOpen"
      :reservation="editing"
      :day="day"
    />
    <StepDialog
      v-model:open="stepOpen"
      :kind="stepKind"
      :reservation="stepRow"
    />
  </AppPage>
</template>

<style scoped>
.reservation-list__erased {
  font-style: italic;
  color: var(--ion-color-medium, #8b897f);
}
.reservation-list__hint {
  margin: 4px 0 0;
  font-size: 0.85rem;
  color: var(--ion-color-medium, #8b897f);
}
</style>
