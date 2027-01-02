<script setup lang="ts">
// Staff → Time Off (STAFF-F08, F17–F20, F24): «All» is the live `staff.time_off.list`, never the reason; «My time
// off» (`staff.time_off.mine`) is one's own with it, and where whoever sees only their own reasons lands. A row opens
// the request with its reason and notes for whoever may read them: their own, or everyone's with
// `staff.view_time_off_detail`, at an address of its own that the table keeps. Every change comes back through the
// stream: nothing here refetches.
import {
  ConfirmDialog,
  type DataTableAction,
  type DataTableColumn,
  type DataTableColumnFilter,
  type DataTableFilterField,
  type DataTableFilters,
  DataTable,
  EmptyState,
  StatusPill,
  useLiveList,
  useRecordWindow,
  useServerTable,
} from '@erplora/ui/components';
import { useCommand, useLive, useLiveClient } from '@erplora/ui/sdk';
import { AppPage, toastError, useSession } from '@erplora/ui/shell';
import { IonSelect, IonSelectOption } from '@ionic/vue';
import { computed, ref, watch, type WritableComputedRef } from 'vue';

import AwayToday from '../components/AwayToday.vue';
import FirstDay from '../components/FirstDay.vue';
import PageNotices, { blockingError } from '../components/PageNotices.vue';
import TimeOffDetailModal from '../components/TimeOffDetailModal.vue';
import TimeOffFormModal from '../components/TimeOffFormModal.vue';
import { useLocale, useT } from '../composables/useT';
import { LEAVE_TYPES, REQUEST_STATUSES, requestStatusTone } from '../lib/enums';
import { dailyHours, dayOfTimeOff, formatDate } from '../lib/format';
import { memberSearch } from '../lib/pickers';
import type { TimeOffDetailOut, TimeOffListIn, TimeOffOut } from '../../../../frontend/generated/operation-types/staff';
import { useAddressValue } from '../../../../base/frontend/lib/address-choice';
import { useSearchedFilter } from '../../../../base/frontend/lib/searched-filter';
import { useAppTabs } from '../../../../base/frontend/lib/app-tabs';
import { readFailed } from '../../../../base/frontend/lib/live-read';

const tabs = useAppTabs('staff');

type View = 'all' | 'mine';

const session = useSession();
const t = useT();
const locale = useLocale();
const client = useLiveClient();

const canManage = computed(() => session.can('staff.manage_time_off'));
const canRequest = computed(() => session.can('staff.request_time_off'));
const readsEveryReason = computed(() => session.can('staff.view_time_off_detail'));

// ── The lists ──────────────────────────────────────────────────────────────────────────────────
/** One's own record: who «mine» is, and whether there is a «My time off» at all. */
const { data: mine } = useLive('staff.member.mine', {});
/** The list in the address; without one, «My time off» for whoever reads only their own reasons. */
const view = useAddressValue('view', {
  valid: (said) => said === 'all' || (said === 'mine' && !!mine.value?.member),
  fallback: () => (mine.value?.member && !readsEveryReason.value ? 'mine' : 'all'),
}) as WritableComputedRef<View>;
/** The table's filters (its funnel, «All» only): a filter not in use is absent. */
const filters = ref<DataTableFilters>({});
const table = useServerTable<NonNullable<TimeOffListIn['sort']>>({ operation: 'staff.time_off.list', sort: '-start_date', filters: () => filterParams(filters.value) });
watch([filters, view], ([now, which]) => table.restart({ narrowed: which === 'all' && Object.keys(now).length > 0 }));

/** The filters as the query takes them: Full day is a yes/no. */
function filterParams(values: DataTableFilters): Partial<TimeOffListIn> {
  const { is_full_day: fullDay, ...rest } = values;
  return { ...rest, ...(fullDay ? { is_full_day: fullDay === 'true' } : {}) } as Partial<TimeOffListIn>;
}

const all = useLiveList(
  'staff.time_off.list',
  () => table.query.value,
  () => table.windows.value,
);
/** One's own requests, with their reason (STAFF-F08). */
const mineList = useLiveList('staff.time_off.mine', () => ({}), () => table.windows.value);

const current = computed(() => (view.value === 'mine' ? mineList : all));
const result = computed(() => current.value.data.value as { rows: TimeOffOut[]; total: number; offset: number } | undefined);
const status = computed(() => current.value.status.value);
const pending = computed(() => current.value.pending.value);
const error = computed(() => current.value.error.value);
const blocked = computed(() => blockingError(error.value));
const ownId = computed(() => mine.value?.member?.id ?? null);

function setView(event: CustomEvent<{ value?: unknown }>): void {
  view.value = event.detail.value === 'mine' ? 'mine' : 'all';
}
// Switching view starts afresh: «My time off» has no search, and its own order (no sort). Once the address says the new
// view, so the table writes over it.
watch(view, () => {
  table.search.value = '';
});

/** Only «All» sorts on the server (`staff.time_off.mine` gives one's own in its own order). */
const sortable = computed(() => view.value === 'all');

/** Only «All» filters (`staff.time_off.mine` takes none): a column's filter, or none at all. */
const filtering = computed(() => view.value === 'all');
const byMember = useSearchedFilter({
  value: () => filters.value.member_id,
  search: memberSearch(client),
  nameOf: async (id) => (await client.api.call('staff.member.detail', { id })).full_name,
});
const byColumn = (filter: DataTableColumnFilter): { filter?: DataTableColumnFilter } => (filtering.value ? { filter } : {});

/** The filters with no column of their own, after the columns' (Member, Type, Status). */
const filterFields = computed<DataTableFilterField[]>(() =>
  filtering.value
    ? [
        { type: 'boolean', key: 'is_full_day', label: t('staff.timeOff.filters.fullDay') },
        { type: 'daterange', key: 'dates', label: t('staff.timeOff.filters.dates'), keys: ['date_from', 'date_to'] },
      ]
    : [],
);

/** «11:00–14:00 each day» for a time off of several days with hours; `null` for any other. */
function hoursOfEachDay(row: TimeOffOut): string | null {
  const hours = dailyHours(row, locale.value);
  return hours && t('staff.timeOff.eachDay', { hours });
}

const columns = computed<DataTableColumn<TimeOffOut>[]>(() => [
  {
    key: 'member_name',
    label: t('staff.timeOff.columns.member'),
    sortable: sortable.value,
    ...byColumn({ ...byMember.value, key: 'member_id' }),
  },
  {
    key: 'leave_type',
    label: t('staff.timeOff.columns.type'),
    sortable: sortable.value,
    priority: 4,
    minWidth: '8.5rem',
    format: (_, row) => t(`staff.leaveType.${row.leave_type}`),
    ...byColumn({ type: 'select', options: LEAVE_TYPES.map((value) => ({ value, label: t(`staff.leaveType.${value}`) })) }),
  },
  // Room for a part day's hour («12/10/2026 9:00 AM»).
  { key: 'start_date', label: t('staff.timeOff.columns.from'), sortable: sortable.value, priority: 2, minWidth: '10.25rem', cell: 'first_day', format: (_, row) => dayOfTimeOff(row, 'start', locale.value) },
  { key: 'end_date', label: t('staff.timeOff.columns.to'), sortable: sortable.value, priority: 3, minWidth: '10.25rem', format: (_, row) => dayOfTimeOff(row, 'end', locale.value) },
  {
    key: 'status',
    label: t('staff.timeOff.columns.status'),
    sortable: sortable.value,
    priority: 1,
    minWidth: '5.75rem',
    cell: 'status',
    format: (_, row) => t(`staff.requestStatus.${row.status}`),
    ...byColumn({ type: 'select', options: REQUEST_STATUSES.map((value) => ({ value, label: t(`staff.requestStatus.${value}`) })) }),
  },
  ...(view.value === 'mine'
    ? [
        {
          key: 'reason',
          label: t('staff.timeOff.columns.reason'),
          priority: 5,
          minWidth: '12rem',
          format: (_: unknown, row: TimeOffOut) => (row as TimeOffDetailOut).reason?.trim() || '—',
        },
      ]
    : [
        // The days of the download carry no hour, so whether it takes the whole day and its hours go in columns of their own.
        { key: 'is_full_day', label: t('staff.timeOff.filters.fullDay'), exportOnly: true },
        { key: 'start_time', label: t('staff.timeOff.columns.eachDayFrom'), exportOnly: true },
        { key: 'end_time', label: t('staff.timeOff.columns.eachDayUntil'), exportOnly: true },
      ]),
]);

// ── Row actions ────────────────────────────────────────────────────────────────────────────────
const busy = ref<string | null>(null);

/** Cancel: a manager any pending or approved request; anyone else only their own pending one. */
function cancellable(row: TimeOffOut): boolean {
  if (canManage.value) return row.status === 'pending' || row.status === 'approved';
  return canRequest.value && row.status === 'pending' && ownId.value !== null && row.member_id === ownId.value;
}

const actions = computed<DataTableAction<TimeOffOut>[]>(() => [
  ...(canManage.value
    ? [
        {
          id: 'approve',
          label: t('staff.timeOff.actions.approve'),
          icon: 'checkmark-circle-outline',
          color: 'primary',
          hidden: (row: TimeOffOut) => row.status !== 'pending',
          loading: (row: TimeOffOut) => busy.value === row.id,
        },
        {
          id: 'reject',
          label: t('staff.timeOff.actions.reject'),
          icon: 'close-circle-outline',
          hidden: (row: TimeOffOut) => row.status !== 'pending',
          loading: (row: TimeOffOut) => busy.value === row.id,
        },
      ]
    : []),
  ...(canManage.value || canRequest.value
    ? [{ id: 'cancel', label: t('staff.timeOff.actions.cancel'), icon: 'ban-outline', color: 'danger', hidden: (row: TimeOffOut) => !cancellable(row) }]
    : []),
]);

const approval = useCommand('staff.time_off.approve');
const rejection = useCommand('staff.time_off.reject');
const cancellation = useCommand('staff.time_off.cancel');
const cancelling = ref<TimeOffOut | null>(null);
const cancelOpen = ref(false);

const failed = (failure: unknown): string => (failure instanceof Error ? failure.message : String(failure));

async function decide(row: TimeOffOut, command: typeof approval | typeof rejection): Promise<void> {
  busy.value = row.id;
  try {
    await command.run({ id: row.id });
  } catch (failure) {
    toastError(failed(failure));
  } finally {
    busy.value = null;
  }
}

function onAction({ actionId, row }: { actionId: string; row: TimeOffOut }): void {
  if (actionId === 'approve' && canManage.value && row.status === 'pending') void decide(row, approval);
  else if (actionId === 'reject' && canManage.value && row.status === 'pending') void decide(row, rejection);
  else if (actionId === 'cancel' && cancellable(row)) {
    cancelling.value = row;
    cancelOpen.value = true;
  }
}

async function cancel(): Promise<void> {
  const row = cancelling.value;
  if (!row) return;
  try {
    await cancellation.run({ id: row.id });
  } catch (failure) {
    toastError(failed(failure));
  } finally {
    cancelOpen.value = false;
  }
}

const cancelMessage = computed(() => {
  const row = cancelling.value;
  if (!row) return '';
  const hours = hoursOfEachDay(row);
  const last = formatDate(row.end_date, locale.value);
  return t('staff.timeOff.cancel.message', {
    name: row.member_name,
    from: formatDate(row.start_date, locale.value),
    to: hours ? `${last}, ${hours}` : last,
  });
});

// ── A request opened, with its reason and notes ───────────────────────────────────────────────────
/** «My time off» holds only one's own; «All» opens only for whoever reads everyone's reasons. */
const rowsOpen = computed(() => view.value === 'mine' || readsEveryReason.value);
/** The request open in its window, by its id: the table keeps it in the address, so a reload or a link opens it. A link
 *  to one whose row does not open is asked of the server, which gives a person only their own. */
const { record, shown: opened, open: detailOpen, show } = useRecordWindow<TimeOffOut>({
  rows: () => (rowsOpen.value ? (result.value?.rows ?? []) : []),
  read: (id) => client.api.call('staff.time_off.detail', { id }),
  readError: () => t('staff.timeOff.loadError'),
});
function openRequest(row: TimeOffOut): void {
  if (rowsOpen.value) show(row);
}

// ── «+» ────────────────────────────────────────────────────────────────────────────────────────
const formOpen = ref(false);
function add(): void {
  formOpen.value = true;
}
</script>

<template>
  <AppPage
    :title="$t('staff.title')"
    content-layout="fill"
    :tabs="tabs"
    :tabs-label="$t('staff.tabs.label')"
  >
    <PageNotices
      testid="staff-time-off"
      :status="status"
      :error="error"
    />
    <AwayToday v-if="!blocked" />
    <DataTable
      v-if="!blocked"
      v-model:search="table.search.value"
      v-model:filters="filters"
      v-model:record="record"
      testid="staff-time-off"
      fill
      server-side
      :table="view === 'all' ? table : undefined"
      :searchable="view === 'all'"
      :filter-fields="filterFields"
      :rows="result?.rows ?? []"
      :total="result?.total ?? 0"
      :page="table.page.value"
      :page-size="table.pageSize.value"
      :sort="sortable ? table.sort.value : undefined"
      :sort-dir="table.dir.value"
      :entity-label="{ one: $t('staff.timeOff.entity.one'), many: $t('staff.timeOff.entity.many') }"
      :loading="pending"
      :error="readFailed(status, error, result !== undefined) && !blocked ? error?.message : undefined"
      :addable="canManage || canRequest"
      :actions="actions"
      :row-clickable="rowsOpen"
      :search-placeholder="$t('staff.timeOff.search')"
      :labels="{ add: $t('staff.add'), loadError: $t('staff.timeOff.loadError'), retry: $t('staff.live.retry') }"
      :columns="columns"
      route-query
      @page-change="table.goToPage"
      @load-more="table.loadMore"
      @page-size-change="table.setPageSize"
      @sort-change="table.setSort"
      @action="onAction"
      @row-click="openRequest"
      @add="add"
      @retry="current.refresh()"
    >
      <template #filters>
        <ion-select
          v-if="mine?.member"
          data-testid="staff-time-off-whose"
          interface="popover"
          :aria-label="$t('staff.timeOff.view.label')"
          :value="view"
          @ion-change="setView"
        >
          <ion-select-option value="all">
            {{ $t('staff.timeOff.view.all') }}
          </ion-select-option>
          <ion-select-option value="mine">
            {{ $t('staff.timeOff.view.mine') }}
          </ion-select-option>
        </ion-select>
      </template>
      <template #first_day="{ row }">
        <FirstDay
          :day="dayOfTimeOff(row, 'start', locale)"
          :hours="hoursOfEachDay(row)"
        />
      </template>
      <template #status="{ row }">
        <StatusPill
          size="sm"
          :tone="requestStatusTone(row.status)"
          :label="$t(`staff.requestStatus.${row.status}`)"
        />
      </template>
      <template #empty>
        <EmptyState
          data-testid="staff-time-off-empty"
          icon="calendar-outline"
          :heading="table.filtered.value && view === 'all' ? $t('staff.noResults') : $t('staff.timeOff.empty')"
          :message="table.filtered.value && view === 'all' ? $t('staff.noResultsMessage') : undefined"
        />
      </template>
    </DataTable>
    <TimeOffDetailModal
      v-if="opened"
      v-model:open="detailOpen"
      :time-off-id="opened.id"
    />
    <TimeOffFormModal
      v-if="canManage || canRequest"
      v-model:open="formOpen"
      :mode="canManage ? 'create' : 'request'"
    />
    <ConfirmDialog
      v-model:open="cancelOpen"
      testid="staff-time-off-cancel"
      tone="danger"
      confirm-icon="ion:ban-outline"
      :title="$t('staff.timeOff.cancel.title')"
      :message="cancelMessage"
      :confirm-label="$t('staff.timeOff.cancel.confirm')"
      :cancel-label="$t('staff.timeOff.cancel.keep')"
      :pending="cancellation.pending.value"
      @confirm="cancel"
    />
  </AppPage>
</template>
