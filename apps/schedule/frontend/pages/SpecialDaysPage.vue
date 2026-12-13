<script setup lang="ts">
// Schedules → Special days (WORKBOOK «Pantallas · Días especiales»): the special days' table alone, filling the page.
import { AppPage } from '@erplora/ui/shell';

import SpecialDaysList from '../components/SpecialDaysList.vue';
import { useAppTabs } from '../../../../base/frontend/lib/app-tabs';

const tabs = useAppTabs('schedule');
</script>

<template>
  <AppPage
    :title="$t('schedule.title')"
    :tabs="tabs"
    :tabs-label="$t('schedule.tabs.label')"
    content-layout="fill"
  >
    <SpecialDaysList />
  </AppPage>
</template>
