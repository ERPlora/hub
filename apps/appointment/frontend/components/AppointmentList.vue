<script setup lang="ts">
// The agenda's «List» (WORKBOOK «Agenda»; the old `ok-data-table`): Time, No., Customer, Service,
// Professional and Status, «Search customer, service…». Per row: Charge, Edit,
// Confirm, Start, Complete, No-show, Cancel, History and Delete — the one the row's state does not allow
// is greyed out, never hidden (`lib/states.ts`, the server's rules); Delete exists only for who may
// delete. The rows are the day's (or the week's) appointments, all of them: the page reads them live.
import {
  DataTable,
  type DataTableAction,
  type DataTableColumn,
  type DataTableFilterField,
  type DataTableLink,
  type DataTableListQuery,
  EmptyState,
  StatusPill,
} from '@erplora/ui/components';
import { computed, ref } from 'vue';

import { useLocale, useT } from '../composables/useT';
import { dayOf, formatShortDate, formatShortDay, formatTime, timeOf } from '../lib/clock';
import { ACTIONS, type AgendaAction, allows, APPOINTMENT_STATUSES, customerLabel, hasOpenCheck, STATUS_TONE } from '../lib/states';
import type { AppointmentRow } from '../../../../frontend/generated/operation-types/appointment';

const props = withDefaults(
  defineProps<{
    rows: AppointmentRow[];
    canAdd: boolean;
    canDelete: boolean;
    loading?: boolean;
    error?: string;
    /** The rows span several days (a week): the time says its day too. */
    withDay?: boolean;
    /** The rows may be of any day (the bookings to confirm): the time says its whole date. */
    withDate?: boolean;
    emptyMessage?: string;
    /** A filter of the agenda's own bar (its status) narrows the rows before they get here. */
    filtered?: boolean;
    /** The read of the rows (the agenda's range and status): the table's «Download» reads it with the search typed. */
    listQuery?: DataTableListQuery;
    /** The table's state in the address, as `DataTable` takes it: the agenda's list and the bookings to confirm each
     *  under their own names. */
    routeQuery?: boolean | string;
  }>(),
  { loading: false, error: undefined, withDay: false, withDate: false, emptyMessage: undefined, filtered: false, listQuery: undefined, routeQuery: undefined },
);

const emit = defineEmits<{ action: [event: { actionId: string; row: AppointmentRow }]; add: []; retry: [] }>();

const t = useT();
const locale = useLocale();

const search = ref('');
const tableLink: DataTableLink = {
  listQuery: computed(() => {
    if (!props.listQuery) return undefined;
    const words = search.value.trim();
    return { ...props.listQuery, params: { ...props.listQuery.params, ...(words ? { search: words } : {}) } };
  }),
};

/** Nothing on screen because of a search or a filter is not a free day or week. */
const emptyHeading = computed(() =>
  props.filtered || search.value.trim() ? t('appointment.list.noMatches') : (props.emptyMessage ?? t('appointment.list.empty')),
);

/** The agenda's own bar filters the list by them, outside the table. */
const screenFilters = computed<DataTableFilterField[]>(() => [
  { key: 'status', type: 'select', label: t('appointment.list.columns.status'), options: APPOINTMENT_STATUSES.map((value) => ({ value, label: t(`appointment.status.${value}`) })) },
  { key: 'date', type: 'daterange', label: t('appointment.toolbar.date') },
]);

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

const columns = computed<DataTableColumn<AppointmentRow>[]>(() => [
  // The cell paints the time; this text names the appointment for its row actions. With its day or its date it keeps
  // the room of a time alone and goes onto more lines where the room is short, so the customer stays beside it.
  { key: 'start', label: t('appointment.list.columns.time'), cell: 'when', minWidth: '6rem', format: (_, row) => `${when(row)} · ${customerLabel(row, t)}` },
  { key: 'number', label: t('appointment.list.columns.number'), priority: 6, minWidth: '11rem' },
  // Stays beside the time on a 360 px phone; a longer name goes onto a second line there, never cut.
  { key: 'customer_name', label: t('appointment.list.columns.customer'), priority: 2, minWidth: '5rem', format: (_, row) => customerLabel(row, t), exportOptions: [{ value: '', label: t('appointment.list.erasedCustomer') }] },
  { key: 'service_names', label: t('appointment.list.columns.service'), priority: 4 },
  {
    key: 'staff_name',
    label: t('appointment.list.columns.staff'),
    priority: 5,
    format: (_, row) => row.staff_name || t('appointment.list.unassigned'),
    exportOptions: [{ value: '', label: t('appointment.list.unassigned') }],
  },
  { key: 'status', label: t('appointment.list.columns.status'), priority: 3, cell: 'status', minWidth: '9rem', exportKey: 'status_label' },
]);

const actions = computed<DataTableAction<AppointmentRow>[]>(() =>
  ACTIONS.filter((id) => id !== 'delete' || props.canDelete).map((id) => ({
    id,
    label: id === 'charge' ? (row: AppointmentRow) => t(hasOpenCheck(row) ? 'appointment.actions.goToCheck' : 'appointment.actions.charge') : t(`appointment.actions.${id}`),
    icon: ICONS[id],
    color: COLORS[id] ?? 'medium',
    pinned: id === 'charge',
    disabled: (row: AppointmentRow) => !allows(id, row),
  })),
);
</script>

<template>
  <DataTable
    testid="appointment-list"
    fill
    searchable
    :table="tableLink"
    :screen-filters="screenFilters"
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
    :route-query="routeQuery"
    @update:search="search = $event"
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
        :heading="emptyHeading"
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
