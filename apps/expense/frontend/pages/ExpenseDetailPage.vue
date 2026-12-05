<script setup lang="ts">
import { useLive } from '@erplora/ui/sdk';
import { AppPage } from '@erplora/ui/shell';

const props = defineProps<{ id: string }>();
useLive('expense.expense.get', () => ({ id: props.id }));
</script>

<template>
  <AppPage
    :title="$t('expense.detail.title')"
    back-href="/expense"
    content-layout="detail-fill"
  />
</template>
