<script setup lang="ts">
// Schedules → Special days (WORKBOOK «Pantallas · Días especiales»): two views, the special days and the overrides,
// one table each filling the page. They are views and not menu entries because every word of the menu also names the
// app for the assistant.
import { useViewQuery, ViewTabs } from '@erplora/ui/components';
import { AppPage } from '@erplora/ui/shell';
import { computed } from 'vue';

import OverridesList from '../components/OverridesList.vue';
import SpecialDaysList from '../components/SpecialDaysList.vue';
import { useAppTabs } from '../../../../base/frontend/lib/app-tabs';
import { useT } from '../composables/useT';

const t = useT();
const tabs = useAppTabs('schedule');
const { view } = useViewQuery(['special-days', 'overrides'] as const);
const views = computed(() => [
  { id: 'special-days' as const, label: t('schedule.specialDays.heading') },
  { id: 'overrides' as const, label: t('schedule.overrides.heading') },
]);
</script>

<template>
  <AppPage
    :title="$t('schedule.title')"
    :tabs="tabs"
    :tabs-label="$t('schedule.tabs.label')"
    content-layout="fill"
  >
    <div class="schedule-special-days page-fill">
      <ViewTabs
        v-model="view"
        :views="views"
        :label="$t('schedule.specialDays.views')"
        testid="schedule-views"
      />
      <SpecialDaysList v-if="view === 'special-days'" />
      <OverridesList v-else />
    </div>
  </AppPage>
</template>

<style scoped>
.schedule-special-days {
  gap: 0.75rem;
}
</style>
