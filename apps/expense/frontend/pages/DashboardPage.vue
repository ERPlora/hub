<script setup lang="ts">
import { AppPage, useSession } from '@erplora/ui/shell';
import { computed } from 'vue';

import { useAppTabs } from '../../../../base/frontend/lib/app-tabs';
import ExpenseReport from '../components/ExpenseReport.vue';
import ReportRestricted from '../components/ReportRestricted.vue';

const tabs = useAppTabs('expense');
const session = useSession();
const seesBalance = computed(() => session.can('expense.view_balance'));
</script>

<template>
  <AppPage
    :title="$t('expense.title')"
    :tabs="tabs"
    :tabs-label="$t('expense.tabs.label')"
  >
    <ExpenseReport v-if="seesBalance" />
    <ReportRestricted v-else />
  </AppPage>
</template>
