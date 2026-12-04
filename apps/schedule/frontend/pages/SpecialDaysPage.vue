<script setup lang="ts">
// Schedules → Special days (WORKBOOK «Pantallas · Días especiales»): two tables one under the other, each
// with its title, as the old screen — the special days (a date) and the overrides (a range of dates).
import { AppPage } from '@erplora/ui/shell';

import OverridesList from '../components/OverridesList.vue';
import SpecialDaysList from '../components/SpecialDaysList.vue';
import { useAppTabs } from '../../../../base/frontend/lib/app-tabs';

const tabs = useAppTabs('schedule');

</script>

<template>
  <AppPage
    :title="$t('schedule.title')"
    :tabs="tabs"
    :tabs-label="$t('schedule.tabs.label')"
  >
    <div class="schedule-special-days">
      <SpecialDaysList />
      <OverridesList />
    </div>
  </AppPage>
</template>

<style scoped>
/* An automatic column would grow to the widest its lists can be, past a narrow page. */
.schedule-special-days {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 1.5rem;
}
</style>
