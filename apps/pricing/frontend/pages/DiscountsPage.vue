<script setup lang="ts">
// Price Lists → Discounts (WORKBOOK «Pantallas · Descuentos»): the discount rules, one live table filling the page
// under the app's tabs (PRICING-F09 to F12 and F17). A discount belongs to no price list.
import { AppPage } from '@erplora/ui/shell';

import RulesTable from '../components/RulesTable.vue';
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
    <RulesTable />
  </AppPage>
</template>
