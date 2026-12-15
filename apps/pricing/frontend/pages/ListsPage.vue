<script setup lang="ts">
// Price Lists: the price lists and the discount rules are two views of one screen, one table each filling the page.
// The rules keep their «rules.» prefix in the address, so a link to them from before the views still works.
import { useViewQuery, ViewTabs } from '@erplora/ui/components';
import { AppPage } from '@erplora/ui/shell';
import { computed } from 'vue';

import PriceListsTable from '../components/PriceListsTable.vue';
import RulesTable from '../components/RulesTable.vue';
import { useT } from '../composables/useT';

const t = useT();
const { view } = useViewQuery(['lists', 'rules'] as const);
const views = computed(() => [
  { id: 'lists' as const, label: t('pricing.views.lists') },
  { id: 'rules' as const, label: t('pricing.views.rules') },
]);
</script>

<template>
  <AppPage
    :title="$t('pricing.title')"
    content-layout="fill"
  >
    <ViewTabs
      v-model="view"
      :views="views"
      :label="$t('pricing.views.label')"
      testid="pricing-view"
    />
    <PriceListsTable v-if="view === 'lists'" />
    <RulesTable v-else />
  </AppPage>
</template>
