<script setup lang="ts">
// Price Lists → Price Lists (WORKBOOK «Pantallas · Tarifas»): the price lists, one live table filling the page under
// the app's tabs (PRICING-F01 to F05). A list opens its detail with its prices (ListDetailPage).
import { AppPage } from '@erplora/ui/shell';

import PriceListsTable from '../components/PriceListsTable.vue';
import { useAppTabs } from '../../../../base/frontend/lib/app-tabs';

const tabs = useAppTabs('pricing');
</script>

<template>
  <AppPage
    :title="$t('pricing.title')"
    content-layout="fill"
    :tabs="tabs"
    :tabs-label="$t('pricing.tabs.label')"
  >
    <PriceListsTable />
  </AppPage>
</template>
