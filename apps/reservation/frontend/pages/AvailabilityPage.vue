<script setup lang="ts">
// Reservations → Availability (WORKBOOK «Pantallas · Disponibilidad»): three views of one page, the day's occupancy, the
// time slots and the blocked dates, one table each filling the page. The day picked in Occupancy (today on the
// business's clock until the person picks another) is the one a new slot or a new blocked date starts on.
import { useViewQuery, ViewTabs } from '@erplora/ui/components';
import { useLive } from '@erplora/ui/sdk';
import { AppPage } from '@erplora/ui/shell';
import { computed, ref, watch } from 'vue';

import { useAppTabs } from '../../../../base/frontend/lib/app-tabs';
import { useWallNow } from '../../../../base/frontend/lib/zone';
import BlockedDatesTable from '../components/BlockedDatesTable.vue';
import OccupancyTable from '../components/OccupancyTable.vue';
import TimeSlotsTable from '../components/TimeSlotsTable.vue';
import { useT } from '../composables/useT';
import { weekdayOf } from '../lib/clock';

const FALLBACK_ZONE = 'Europe/Madrid';

const t = useT();
const tabs = useAppTabs('reservation');
const { view } = useViewQuery(['occupancy', 'slots', 'blocked'] as const);
const views = computed(() => [
  { id: 'occupancy' as const, label: t('reservation.availability.occupancy') },
  { id: 'slots' as const, label: t('reservation.availability.slots') },
  { id: 'blocked' as const, label: t('reservation.availability.blocked') },
]);

const { data: settings } = useLive('reservation.settings.get', {});
const { today } = useWallNow(() => settings.value?.timezone ?? FALLBACK_ZONE);
const day = ref(today.value);
const dayTouched = ref(false);
watch(today, (value) => {
  if (!dayTouched.value) day.value = value;
});
function setDay(value: string): void {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value === day.value) return;
  dayTouched.value = true;
  day.value = value;
}
</script>

<template>
  <AppPage
    :title="$t('reservation.title')"
    :tabs="tabs"
    :tabs-label="$t('reservation.tabs.label')"
    content-layout="fill"
  >
    <ViewTabs
      v-model="view"
      :views="views"
      :label="$t('reservation.availability.views')"
      testid="reservation-availability-views"
    />
    <OccupancyTable
      v-if="view === 'occupancy'"
      :day="day"
      @update:day="setDay"
    />
    <TimeSlotsTable
      v-else-if="view === 'slots'"
      :weekday="weekdayOf(day)"
    />
    <BlockedDatesTable
      v-else
      :day="day"
    />
  </AppPage>
</template>
