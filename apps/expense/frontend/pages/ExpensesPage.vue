<script setup lang="ts">
import { AppPage, type ShellTab } from '@erplora/ui/shell';
import { computed } from 'vue';
import { useRoute } from 'vue-router';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import BalanceReport from '../components/BalanceReport.vue';
import ExpenseList from '../components/ExpenseList.vue';
import SupplierList from '../components/SupplierList.vue';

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
    <SupplierList v-if="section === 'suppliers'" />
    <BalanceReport v-else-if="section === 'balance'" />
    <ExpenseList v-else />
  </AppPage>
</template>
