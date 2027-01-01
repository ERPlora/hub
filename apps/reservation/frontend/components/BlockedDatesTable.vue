<script setup lang="ts">
// Availability › Blocked dates: the live `reservation.blocked_date.list` — Date, Reason and Hours (the whole day or
// from–to); «Add blocked date» and «Remove» (asks first) for whoever may change them.
import { ConfirmDialog, DataTable, type DataTableColumn, type DataTableFilters, EmptyState, useLiveList, useServerTable } from '@erplora/ui/components';
import { computed, ref } from 'vue';

import { useRowRemoval } from '../composables/useRowRemoval';
import { useLocale, useT } from '../composables/useT';
import { formatShortDate, formatTime } from '../lib/clock';
import type { BlockedDateListIn, BlockedDateOut } from '../../../../frontend/generated/operation-types/reservation';
import BlockedDateFormModal from './BlockedDateFormModal.vue';
import PageNotices, { blockingError } from './PageNotices.vue';
import { readFailed } from '../../../../base/frontend/lib/live-read';

/** The date a new block starts on: the day picked in Occupancy. */
defineProps<{ day: string }>();

const t = useT();
const locale = useLocale();
const time = (hhmm: string): string => formatTime(hhmm, locale.value);

const table = useServerTable<NonNullable<BlockedDateListIn['sort']>>({ sort: 'date' });
const filters = ref<DataTableFilters>({});
const dates = useLiveList(
  'reservation.blocked_date.list',
  () => ({
    ...(filters.value.date ? { date_from: filters.value.date, date_to: filters.value.date } : {}),
    ...(filters.value.is_full_day ? { is_full_day: filters.value.is_full_day === 'true' } : {}),
    sort: table.query.value.sort,
  }),
  () => table.windows.value,
);
const blocked = computed(() => blockingError(dates.error.value));
function onFilters(next: DataTableFilters): void {
  filters.value = next;
  table.restart({ narrowed: Object.keys(next).length > 0 });
}

const hoursOf = (row: BlockedDateOut): string =>
  row.is_full_day ? t('reservation.availability.wholeDay') : `${time(row.blocked_from ?? '')}–${time(row.blocked_until ?? '')}`;

const columns = computed<DataTableColumn<BlockedDateOut>[]>(() => [
  {
    key: 'date',
    label: t('reservation.availability.columns.date'),
    sortable: true,
    format: (_, row) => formatShortDate(row.date, locale.value),
    filter: { type: 'date' },
  },
  { key: 'reason', label: t('reservation.availability.columns.reason'), sortable: true, priority: 1 },
  {
    key: 'is_full_day',
    label: t('reservation.availability.columns.hours'),
    sortable: true,
    priority: 2,
    format: (_, row) => hoursOf(row),
    filter: {
      type: 'select',
      options: [
        { value: 'true', label: t('reservation.availability.wholeDay') },
        { value: 'false', label: t('reservation.availability.someHours') },
      ],
    },
  },
]);

const { allowed: canChange, actions, going, confirm: confirmRemove, pending: removing } = useRowRemoval<BlockedDateOut>(
  'reservation.blocked_date.delete',
  'reservation.change_blockeddate',
);
const formOpen = ref(false);

const removeMessage = computed(() =>
  going.value ? t('reservation.availability.removeBlocked.message', { date: formatShortDate(going.value.date, locale.value) }) : '',
);
</script>

<template>
  <section class="page-fill">
    <PageNotices
      testid="reservation-availability-blocked"
      :status="dates.status.value"
      :error="dates.error.value"
    />
    <DataTable
      v-if="!blocked"
      testid="reservation-availability-blocked"
      server-side
      fill
      :filters="filters"
      :rows="dates.data.value?.rows ?? []"
      :total="dates.data.value?.total ?? 0"
      :page="table.page.value"
      :page-size="table.pageSize.value"
      :sort="table.sort.value"
      :sort-dir="table.dir.value"
      :entity-label="{ one: $t('reservation.availability.blockedEntity.one'), many: $t('reservation.availability.blockedEntity.many') }"
      :loading="dates.pending.value"
      :error="readFailed(dates.status.value, dates.error.value, dates.data.value !== undefined) ? $t('reservation.availability.blockedError') : undefined"
      :addable="canChange"
      :actions="actions"
      :labels="{ add: $t('reservation.availability.addBlocked'), loadError: $t('reservation.availability.blockedError'), retry: $t('reservation.retry') }"
      :columns="columns"
      route-query="blocked"
      @filters-change="onFilters"
      @page-change="table.goToPage"
      @load-more="table.loadMore"
      @page-size-change="table.setPageSize"
      @sort-change="table.setSort"
      @add="formOpen = true"
      @action="({ row }: { row: BlockedDateOut }) => (going = row)"
      @retry="dates.refresh()"
    >
      <template #empty>
        <EmptyState
          icon="calendar-outline"
          :heading="table.filtered.value ? $t('reservation.availability.noBlockedMatches') : $t('reservation.availability.emptyBlocked')"
        />
      </template>
    </DataTable>
    <BlockedDateFormModal
      v-model:open="formOpen"
      :day="day"
    />
    <ConfirmDialog
      :open="going !== null"
      testid="reservation-availability-remove-blocked"
      tone="danger"
      :title="t('reservation.availability.removeBlocked.title')"
      :message="removeMessage"
      :confirm-label="t('reservation.availability.removeBlocked.confirm')"
      :cancel-label="t('reservation.cancelButton')"
      :pending="removing"
      @update:open="(value: boolean) => !value && (going = null)"
      @confirm="confirmRemove"
      @cancel="going = null"
    />
  </section>
</template>
