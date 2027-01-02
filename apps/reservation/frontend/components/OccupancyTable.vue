<script setup lang="ts">
// Availability › Occupancy: a date with the opening hours of Schedules and the day's blocks above, and per slot (live
// `reservation.availability.day`, the gate's own count) what it holds — a full one dimmed with «Full» (OpenTable, Resy:
// visible, not hidden), one that starts with the business closed marked «Outside opening hours».
import { DataTable, type DataTableColumn, DateField, EmptyState, StatusPill } from '@erplora/ui/components';
import { useLive } from '@erplora/ui/sdk';
import { computed } from 'vue';

import { useLocale, useT } from '../composables/useT';
import { formatTime } from '../lib/clock';
import { spansLine } from '../lib/states';
import type { SlotLoadOut } from '../../../../frontend/generated/operation-types/reservation';
import PageNotices, { blockingError } from './PageNotices.vue';
import { readFailed } from '../../../../base/frontend/lib/live-read';

const props = defineProps<{ day: string }>();
const emit = defineEmits<{ 'update:day': [day: string] }>();

const t = useT();
const locale = useLocale();
const occupancy = useLive('reservation.availability.day', () => ({ date: props.day }));
const figures = computed(() => occupancy.data.value);
const blocked = computed(() => blockingError(occupancy.error.value));
const time = (hhmm: string): string => formatTime(hhmm, locale.value);

const hoursLine = computed(() => {
  const now = figures.value;
  if (!now) return '';
  if (!now.hours_restricted) return t('reservation.availability.noHours');
  if (!now.spans.length) return t('reservation.availability.closedBySchedule');
  return t('reservation.availability.hours', { spans: spansLine(now.spans, time) });
});
const blocksLine = computed(() =>
  (figures.value?.blocks ?? [])
    .map((block) =>
      block.is_full_day
        ? t('reservation.availability.blockedDay', { reason: block.reason || '—' })
        : t('reservation.availability.blockedHours', {
            from: time(block.blocked_from ?? ''),
            to: time(block.blocked_until ?? ''),
            reason: block.reason || '—',
          }),
    )
    .join(' · '),
);

// The slots go by their start, as the server gives them: no sorting, as the old occupancy table.
const columns = computed<DataTableColumn<SlotLoadOut>[]>(() => [
  { key: 'slot', label: t('reservation.availability.columns.slot'), cell: 'slot', sortable: false },
  { key: 'reserved', label: t('reservation.availability.columns.reserved'), align: 'right', priority: 2, cell: 'reserved', sortable: false },
  { key: 'max_reservations', label: t('reservation.availability.columns.max'), align: 'right', priority: 4, cell: 'max', sortable: false },
  { key: 'covers', label: t('reservation.availability.columns.covers'), align: 'right', priority: 3, cell: 'covers', sortable: false },
  { key: 'available', label: t('reservation.availability.columns.available'), align: 'right', priority: 1, cell: 'available', sortable: false },
]);
</script>

<template>
  <section class="page-fill">
    <PageNotices
      testid="reservation-availability-occupancy"
      :status="occupancy.status.value"
      :error="occupancy.error.value"
    />
    <template v-if="!blocked">
      <div class="reservation-occupancy__bar">
        <DateField
          class="reservation-occupancy__date"
          testid="reservation-availability-date"
          :model-value="day"
          :label="$t('reservation.availability.date')"
          required
          @update:model-value="(value: string) => emit('update:day', value)"
        />
        <div class="reservation-occupancy__notes">
          <p
            v-if="hoursLine"
            data-testid="reservation-availability-hours"
          >
            {{ hoursLine }}
          </p>
          <p
            v-if="blocksLine"
            class="reservation-occupancy__blocked"
            data-testid="reservation-availability-blocks"
          >
            {{ blocksLine }}
          </p>
        </div>
      </div>
      <DataTable
        testid="reservation-availability-occupancy"
        row-key="id"
        fill
        :rows="figures?.slots ?? []"
        :columns="columns"
        :page-size="50"
        :loading="occupancy.pending.value"
        :error="readFailed(occupancy.status.value, occupancy.error.value, occupancy.data.value !== undefined) ? $t('reservation.availability.occupancyError') : undefined"
        :labels="{ loadError: $t('reservation.availability.occupancyError'), retry: $t('reservation.retry') }"
        :empty-message="$t('reservation.availability.emptyOccupancy')"
        route-query
        @retry="occupancy.refresh()"
      >
        <template #slot="{ row }">
          <span :class="{ 'reservation-availability__full': row.full }">{{ time(row.start_time) }}–{{ time(row.end_time) }}</span>
        </template>
        <template #reserved="{ row }">
          <span :class="{ 'reservation-availability__full': row.full }">{{ row.reserved }}</span>
        </template>
        <template #max="{ row }">
          <span :class="{ 'reservation-availability__full': row.full }">{{ row.max_reservations }}</span>
        </template>
        <template #covers="{ row }">
          <span :class="{ 'reservation-availability__full': row.full }">{{ row.max_covers === null ? row.covers : `${row.covers} / ${row.max_covers}` }}</span>
        </template>
        <template #available="{ row }">
          <StatusPill
            v-if="row.full"
            size="sm"
            tone="danger"
            :label="$t('reservation.availability.full')"
          /><strong v-else>{{ row.available }}</strong>{{ row.in_hours ? '' : ' ' }}<StatusPill
            v-if="!row.in_hours"
            size="sm"
            tone="warning"
            :label="$t('reservation.availability.outside')"
          />
        </template>
        <template #empty>
          <EmptyState
            icon="time-outline"
            :heading="$t('reservation.availability.emptyOccupancy')"
          />
        </template>
      </DataTable>
    </template>
  </section>
</template>

<style scoped>
.reservation-occupancy__bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
  margin: 8px 0;
}
.reservation-occupancy__date {
  max-width: 12rem;
  --min-height: 44px;
}
.reservation-occupancy__notes p {
  margin: 0;
  font-size: 0.9rem;
}
.reservation-occupancy__blocked {
  color: var(--ion-color-danger, #eb445a);
  font-weight: 600;
}
.reservation-availability__full {
  opacity: 0.55;
}
</style>
