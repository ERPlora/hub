<script setup lang="ts">
// Price Lists (WORKBOOK «Pantallas · Tarifas»): the old module's one screen, «Price lists» on top and
// «Discount rules» under it, each its own live table with its title (PRICING-F01 to F05, F09 to F12). A list opens its
// detail with its prices (ListDetailPage).
import { AppPage } from '@erplora/ui/shell';

import PriceListsTable from '../components/PriceListsTable.vue';
import RulesTable from '../components/RulesTable.vue';
</script>

<template>
  <AppPage :title="$t('pricing.title')">
    <div class="pricing-page">
      <PriceListsTable />
      <RulesTable />
    </div>
  </AppPage>
</template>

<style scoped>
.pricing-page {
  display: grid;
  gap: 8px;
}
</style>
