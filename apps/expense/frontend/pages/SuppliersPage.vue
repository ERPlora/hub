<script setup lang="ts">
import { AppPage } from '@erplora/ui/shell';

import { useAppTabs } from '../../../../base/frontend/lib/app-tabs';
import SupplierList from '../components/SupplierList.vue';

const tabs = useAppTabs('expense');
</script>

<template>
  <AppPage
    :title="$t('expense.title')"
    :tabs="tabs"
    :tabs-label="$t('expense.tabs.label')"
  >
    <SupplierList />
  </AppPage>
</template>
