<script setup lang="ts">
import { HubIcon } from '@erplora/ui/shell';
import { IonButton, IonChip } from '@ionic/vue';
import { useRouter } from 'vue-router';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { formatMoney, useBusinessMoney } from '../../../../base/frontend/lib/money';

const props = defineProps<{ summary: { count: number; total: number; vat: number } }>();
const { locale } = useBaseI18n();
const money = useBusinessMoney();
const router = useRouter();
const amount = (value: number) => formatMoney(value, locale.value, money.value);
</script>

<template>
  <section
    class="expense-review-complete"
    data-testid="expense-review-complete"
    role="status"
  >
    <HubIcon name="ion:checkmark-done-outline" />
    <h2>{{ $t('expense.review.complete') }}</h2>
    <div class="expense-review-complete__stats">
      <ion-chip>
        <span>{{ $t('expense.review.confirmedCount', props.summary.count) }}</span>
      </ion-chip>
      <ion-chip>
        <span>{{ $t('expense.review.confirmedTotal', { amount: amount(summary.total) }) }}</span>
      </ion-chip>
      <ion-chip>
        <span>{{ $t('expense.review.confirmedVat', { amount: amount(summary.vat) }) }}</span>
      </ion-chip>
    </div>
    <ion-button
      data-testid="expense-review-balance"
      @click="router.push('/expense?tab=balance')"
    >
      {{ $t('expense.review.viewBalance') }}
    </ion-button>
  </section>
</template>

<style scoped>
.expense-review-complete {
  display: grid;
  place-content: center;
  justify-items: center;
  gap: 14px;
  min-height: 320px;
  padding: 28px;
  text-align: center;
}
.expense-review-complete > ion-icon {
  color: var(--ion-color-success);
  font-size: 52px;
}
.expense-review-complete h2 {
  margin: 0;
}
.expense-review-complete__stats {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
}
.expense-review-complete ion-chip {
  min-height: 44px;
}
</style>
