<script setup lang="ts">
// Availability › Time slots: the live `reservation.time_slot.list` — Day («Thursday · 8:00 PM»), To, Max and Max guests;
// «Add slot» and «Remove» (asks first) for whoever may change them.
import {
  ConfirmDialog,
  DataTable,
  type DataTableAction,
  type DataTableColumn,
  type DataTableFilters,
  EmptyState,
} from '@erplora/ui/components';
import { useCommand } from '@erplora/ui/sdk';
import { toastError, useSession } from '@erplora/ui/shell';
import { computed, ref, shallowRef } from 'vue';

import { useLiveList } from '../composables/useLiveList';
import { useServerTable } from '../composables/useServerTable';
import { useLocale, useT } from '../composables/useT';
import { formatTime } from '../lib/clock';
import { WEEKDAYS, weekdayKey } from '../lib/weekdays';
import type { TimeSlotOut } from '../operations/slots';
import PageNotices, { blockingError } from './PageNotices.vue';
import SlotFormModal from './SlotFormModal.vue';

/** The weekday a new slot starts on: the one of the day picked in Occupancy. */
defineProps<{ weekday: number }>();

const session = useSession();
const t = useT();
const locale = useLocale();
const canChange = computed(() => session.can('reservation.change_timeslot'));
const time = (hhmm: string): string => formatTime(hhmm, locale.value);

const table = useServerTable({ sort: 'day_of_week' });
const filters = ref<DataTableFilters>({});
const slots = useLiveList(
  'reservation.time_slot.list',
  () => ({
    ...(filters.value.day_of_week ? { day_of_week: Number(filters.value.day_of_week) } : {}),
    sort: table.query.value.sort,
  }),
  () => table.windows.value,
);
table.followResult(slots.data);
const blocked = computed(() => blockingError(slots.error.value));
function onFilters(next: DataTableFilters): void {
  filters.value = next;
  table.restart({ narrowed: Object.keys(next).length > 0 });
}

const columns = computed<DataTableColumn<TimeSlotOut>[]>(() => [
  {
    key: 'day_of_week',
    label: t('reservation.availability.columns.day'),
    sortable: true,
    format: (_, row) => `${t(weekdayKey(row.day_of_week))} · ${time(row.start_time)}`,
    filter: { type: 'select', options: WEEKDAYS.map((name, index) => ({ value: String(index), label: t(`reservation.weekday.${name}`) })) },
  },
  { key: 'end_time', label: t('reservation.availability.columns.to'), sortable: true, priority: 1, format: (_, row) => time(row.end_time) },
  {
    key: 'max_reservations',
    label: t('reservation.availability.columns.maxReservations'),
    sortable: true,
    align: 'right',
    priority: 2,
    format: (_, row) => String(row.max_reservations),
  },
  {
    key: 'max_covers',
    label: t('reservation.availability.columns.maxCovers'),
    align: 'right',
    priority: 3,
    format: (_, row) => (row.max_covers === null ? t('reservation.availability.noLimit') : String(row.max_covers)),
  },
]);

const actions = computed<DataTableAction<TimeSlotOut>[]>(() =>
  canChange.value ? [{ id: 'remove', label: t('reservation.availability.remove'), icon: 'trash-outline', color: 'danger' }] : [],
);
const remove = useCommand('reservation.time_slot.delete');
const going = shallowRef<TimeSlotOut | null>(null);
const formOpen = ref(false);

async function confirmRemove(): Promise<void> {
  const row = going.value;
  if (!row) return;
  try {
    await remove.run({ id: row.id });
  } catch (caught) {
    toastError((caught as Error)?.message || t('reservation.availability.removeFailed'));
  } finally {
    going.value = null;
  }
}

const removeMessage = computed(() => {
  const row = going.value;
  return row
    ? t('reservation.availability.removeSlot.message', { day: t(weekdayKey(row.day_of_week)), from: time(row.start_time), to: time(row.end_time) })
    : '';
});
</script>

<template>
  <section class="page-fill">
    <PageNotices
      testid="reservation-availability-slots"
      :status="slots.status.value"
      :error="slots.error.value"
    />
    <DataTable
      v-if="!blocked"
      testid="reservation-availability-slots"
      server-side
      fill
      :filters="filters"
      :rows="slots.data.value?.rows ?? []"
      :total="slots.data.value?.total ?? 0"
      :page="table.page.value"
      :page-size="table.pageSize.value"
      :sort="table.sort.value"
      :sort-dir="table.dir.value"
      :entity-label="{ one: $t('reservation.availability.slotEntity.one'), many: $t('reservation.availability.slotEntity.many') }"
      :loading="slots.status.value === 'loading'"
      :error="slots.status.value === 'error' ? $t('reservation.availability.slotsError') : undefined"
      :addable="canChange"
      :actions="actions"
      :labels="{ add: $t('reservation.availability.addSlot'), loadError: $t('reservation.availability.slotsError'), retry: $t('reservation.retry') }"
      :columns="columns"
      route-query="slots"
      @filters-change="onFilters"
      @page-change="table.goToPage"
      @load-more="table.loadMore"
      @page-size-change="table.setPageSize"
      @sort-change="table.setSort"
      @add="formOpen = true"
      @action="({ row }: { row: TimeSlotOut }) => (going = row)"
      @retry="slots.refresh()"
    >
      <template #empty>
        <EmptyState
          icon="time-outline"
          :heading="$t('reservation.availability.emptySlots')"
        />
      </template>
    </DataTable>
    <SlotFormModal
      v-model:open="formOpen"
      :weekday="weekday"
    />
    <ConfirmDialog
      :open="going !== null"
      testid="reservation-availability-remove-slot"
      tone="danger"
      :title="t('reservation.availability.removeSlot.title')"
      :message="removeMessage"
      :confirm-label="t('reservation.availability.removeSlot.confirm')"
      :cancel-label="t('reservation.cancelButton')"
      :pending="remove.pending.value"
      @update:open="(value: boolean) => !value && (going = null)"
      @confirm="confirmRemove"
      @cancel="going = null"
    />
  </section>
</template>
