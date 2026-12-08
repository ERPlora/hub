<script setup lang="ts">
// The agenda's «List» (WORKBOOK «Agenda»; the old `ok-data-table`): Time, No., Customer, Service,
// Professional and Status, «Search customer, service…». Per row: Charge, Edit,
// Confirm, Start, Complete, No-show, Cancel, History and Delete — the one the row's state does not allow
// is greyed out, never hidden (`lib/states.ts`, the server's rules); Delete exists only for who may
// delete. The rows are the day's (or the week's) appointments, all of them: the page reads them live, and hands its
// read on so that «Download» and «Analyze» read them too, with the table's search and order.
import {
  DataTable,
  type DataTableAction,
  type DataTableColumn,
  type DataTableListQuery,
  type DataTableSort,
  EmptyState,
  StatusPill,
} from '@erplora/ui/components';
import { computed, ref } from 'vue';

import { useLocale, useT } from '../composables/useT';
import { dayOf, formatShortDate, formatShortDay, formatTime, timeOf } from '../lib/clock';
import { ACTIONS, type AgendaAction, allows, customerLabel, hasOpenCheck, STATUS_TONE } from '../lib/states';
import type { AppointmentRow } from '../operations/appointments';

const props = withDefaults(
  defineProps<{
    rows: AppointmentRow[];
    now: Date;
    canAdd: boolean;
    canDelete: boolean;
    loading?: boolean;
    error?: string;
    /** The rows span several days (a week): the time says its day too. */
    withDay?: boolean;
    /** The rows may be of any day (the bookings to confirm): the time says its whole date. */
    withDate?: boolean;
    emptyMessage?: string;
    /** The read the page follows for these rows, without the table's search and order. */
    listQuery?: DataTableListQuery;
  }>(),
  { loading: false, error: undefined, withDay: false, withDate: false, emptyMessage: undefined, listQuery: undefined },
);

const emit = defineEmits<{ action: [event: { actionId: string; row: AppointmentRow }]; add: []; retry: [] }>();

const t = useT();
const locale = useLocale();

/** The table's own search and order, which the server takes as well. */
const search = ref('');
const sort = ref<DataTableSort | null>(null);
const tableQuery = computed<DataTableListQuery | undefined>(() => {
  if (!props.listQuery) return undefined;
  const text = search.value.trim();
  const order = sort.value?.sort ? `${sort.value.dir === 'desc' ? '-' : ''}${sort.value.sort}` : undefined;
  return { ...props.listQuery, params: { ...props.listQuery.params, ...(text ? { search: text } : {}), ...(order ? { sort: order } : {}) } };
});

const ICONS: Record<AgendaAction, string> = {
  charge: 'cash-outline',
  edit: 'create-outline',
  confirm: 'checkmark-outline',
  start: 'sync-outline',
  complete: 'checkmark-circle-outline',
  no_show: 'person-remove-outline',
  cancel: 'close-circle-outline',
  history: 'time-outline',
  delete: 'trash-outline',
};
const COLORS: Partial<Record<AgendaAction, string>> = {
  charge: 'success',
  edit: 'primary',
  confirm: 'success',
  start: 'primary',
  complete: 'success',
  no_show: 'warning',
  cancel: 'danger',
  delete: 'danger',
};

const when = (row: AppointmentRow): string => {
  const time = formatTime(timeOf(row.start), locale.value);
  if (props.withDate) return `${formatShortDate(dayOf(row.start), locale.value)} · ${time}`;
  return props.withDay ? `${formatShortDay(dayOf(row.start), locale.value)} · ${time}` : time;
};
const timeWidth = computed(() => (props.withDate ? '12rem' : props.withDay ? '9rem' : '6rem'));

const columns = computed<DataTableColumn<AppointmentRow>[]>(() => [
  // The cell paints the time; this text names the appointment for its row actions.
  { key: 'start', label: t('appointment.list.columns.time'), cell: 'when', minWidth: timeWidth.value, format: (_, row) => `${when(row)} · ${customerLabel(row, t)}` },
  { key: 'number', label: t('appointment.list.columns.number'), priority: 6, minWidth: '11rem' },
  { key: 'customer_name', label: t('appointment.list.columns.customer'), priority: 2, format: (_, row) => customerLabel(row, t) },
  // The server cannot order by a list of services: the screen and its download keep the same order.
  { key: 'service_names', label: t('appointment.list.columns.service'), priority: 4, sortable: false },
  {
    key: 'staff_name',
    label: t('appointment.list.columns.staff'),
    priority: 5,
    format: (_, row) => (row.staff_id ? row.staff_name : t('appointment.list.unassigned')),
  },
  {
    key: 'status',
    label: t('appointment.list.columns.status'),
    priority: 3,
    cell: 'status',
    minWidth: '9rem',
    exportOptions: (Object.keys(STATUS_TONE) as AppointmentRow['status'][]).map((value) => ({ value, label: t(`appointment.status.${value}`) })),
  },
]);

const actions = computed<DataTableAction<AppointmentRow>[]>(() =>
  ACTIONS.filter((id) => id !== 'delete' || props.canDelete).map((id) => ({
    id,
    label: id === 'charge' ? (row: AppointmentRow) => t(hasOpenCheck(row) ? 'appointment.actions.goToCheck' : 'appointment.actions.charge') : t(`appointment.actions.${id}`),
    icon: ICONS[id],
    color: COLORS[id] ?? 'medium',
    pinned: id === 'charge',
    disabled: (row: AppointmentRow) => !allows(id, row, props.now),
  })),
);
</script>

<template>
  <DataTable
    v-model:search="search"
    testid="appointment-list"
    :list-query="tableQuery"
    fill
    searchable
    :rows="rows"
    :columns="columns"
    :actions="actions"
    :page-size="100"
    :search-keys="['number', 'customer_name', 'service_names', 'staff_name']"
    :search-placeholder="$t('appointment.list.search')"
    :entity-label="{ one: $t('appointment.list.entity.one'), many: $t('appointment.list.entity.many') }"
    :loading="loading"
    :error="error"
    :addable="canAdd"
    :labels="{ add: $t('appointment.toolbar.add'), loadError: $t('appointment.list.loadError'), retry: $t('appointment.retry') }"
    @sort-change="sort = $event"
    @action="emit('action', $event)"
    @add="emit('add')"
    @retry="emit('retry')"
  >
    <template #when="{ row }">
      {{ when(row) }}
    </template>
    <template #status="{ row }">
      <span class="appointment-status">
        <StatusPill
          size="sm"
          :tone="STATUS_TONE[row.status as AppointmentRow['status']]"
          :label="t(`appointment.status.${row.status}`)"
        />
        <StatusPill
          v-if="row.sale_id"
          size="sm"
          tone="success"
          :label="$t('appointment.list.charged')"
        />
      </span>
    </template>
    <template #empty>
      <EmptyState
        data-testid="appointment-list-empty"
        icon="calendar-outline"
        :heading="emptyMessage ?? $t('appointment.list.empty')"
      />
    </template>
  </DataTable>
</template>

<style scoped>
.appointment-status {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 4px;
}
</style>
