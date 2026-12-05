<script setup lang="ts">
import { AppPage } from '@erplora/ui/shell';
import { computed } from 'vue';
import { useRoute } from 'vue-router';

import BalanceReport from '../components/BalanceReport.vue';
import ExpenseList from '../components/ExpenseList.vue';
import ExpenseTabs from '../components/ExpenseTabs.vue';
import SupplierList from '../components/SupplierList.vue';

const route = useRoute();
const section = computed(() => route.query.tab);
</script>

<template>
  <AppPage :title="$t('expense.title')">
    <ExpenseTabs />
    <SupplierList v-if="section === 'suppliers'" />
    <BalanceReport v-else-if="section === 'balance'" />
    <ExpenseList v-else />
  </AppPage>
</template>
