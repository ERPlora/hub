<script setup lang="ts">
import { AppPage, type ShellTab } from '@erplora/ui/shell';
import { computed } from 'vue';
import { useRoute } from 'vue-router';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import ExpenseList from '../components/ExpenseList.vue';

const route = useRoute();
const { t } = useBaseI18n();
const tabs = computed<ShellTab[]>(() => [
  { id: 'expenses', label: t('expense.tabs.expenses'), icon: 'ion:receipt-outline', to: '/expense' },
  { id: 'suppliers', label: t('expense.tabs.suppliers'), icon: 'ion:people-outline', to: '/expense?tab=suppliers' },
  { id: 'balance', label: t('expense.tabs.balance'), icon: 'ion:wallet-outline', to: '/expense?tab=balance' },
]);
const section = computed(() => route.query.tab);
</script>

<template>
  <AppPage
    :title="$t('expense.title')"
    :tabs="tabs"
    :tabs-label="$t('expense.tabs.label')"
  >
    <div
      v-if="section === 'suppliers'"
      data-testid="expense-suppliers"
    />
    <div
      v-else-if="section === 'balance'"
      data-testid="expense-balance"
    />
    <ExpenseList v-else />
  </AppPage>
</template>
