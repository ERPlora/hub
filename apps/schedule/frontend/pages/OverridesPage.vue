<script setup lang="ts">
// Schedules → Temporary changes (WORKBOOK «Pantallas · Cambios temporales»): the temporary changes' table alone,
// filling the page.
import { AppPage } from '@erplora/ui/shell';

import OverridesList from '../components/OverridesList.vue';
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
    <OverridesList />
  </AppPage>
</template>
