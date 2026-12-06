<script setup lang="ts">
import { IonSegment, IonSegmentButton } from '@ionic/vue';
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';

const route = useRoute();
const router = useRouter();
const active = computed(() => {
  const tab = route.query.tab;
  return tab === 'suppliers' || tab === 'balance' ? tab : 'expenses';
});
const sections = ['expenses', 'suppliers', 'balance'] as const;

function open(section: (typeof sections)[number]): void {
  const period = typeof route.query.period === 'string' ? { period: route.query.period } : {};
  void router.push({ path: '/expense', query: section === 'expenses' ? period : { tab: section, ...period } });
}
</script>

<template>
  <nav
    class="expense-tabs"
    :aria-label="$t('expense.tabs.label')"
  >
    <ion-segment
      :value="active"
      :aria-label="$t('expense.tabs.label')"
    >
      <ion-segment-button
        v-for="section in sections"
        :key="section"
        :value="section"
        :data-testid="`expense-tab-${section}`"
        @click="open(section)"
      >
        <span>{{ $t(`expense.tabs.${section}`) }}</span>
      </ion-segment-button>
    </ion-segment>
  </nav>
</template>

<style scoped>
.expense-tabs {
  margin-bottom: 12px;
  border-bottom: 1px solid var(--ep-border-color);
  background: var(--ion-card-background);
}
.expense-tabs ion-segment-button {
  min-height: 44px;
}
</style>
