<script setup lang="ts">
import { InlineFeedback } from '@erplora/ui/components';

import { computed } from 'vue';

import { useBusinessToday } from '../../../../base/frontend/lib/zone';
import { ALL_DATES, readExpensePeriod } from '../lib/expensePeriod';
import ReportFigures from './ReportFigures.vue';
import ReportSection from './ReportSection.vue';
import ReviewList from './ReviewList.vue';

const today = useBusinessToday();
const period = computed(() => readExpensePeriod(today.value));
const TO_REVIEW = { path: '/expense/expenses', query: { status: 'to_review', period: ALL_DATES } };
</script>

<template>
  <section
    class="expense-report-restricted"
    data-testid="expense-report-restricted"
  >
    <InlineFeedback
      tone="warning"
      icon="ion:lock-closed-outline"
      :heading="$t('expense.balance.noPermission')"
    >
      {{ $t('expense.balance.noPermissionBody') }}
    </InlineFeedback>
    <ReportFigures
      :period="period"
      :loading="false"
      :failed="false"
      restricted
    />
    <ReportSection
      :title="$t('expense.report.latestToReview')"
      :to="TO_REVIEW"
      :link-label="$t('expense.report.openToReview')"
      testid="expense-report-review"
    >
      <ReviewList />
    </ReportSection>
  </section>
</template>

<style scoped>
.expense-report-restricted {
  display: grid;
  gap: 0.875rem;
}
.expense-report-restricted > :deep(.expense-report-section) {
  margin-top: 0;
}
</style>
