<script setup lang="ts">
// The bar under the products on a tablet or a phone (SALES_ORDER-F02): how many lines, how many still to weigh and what
// they add up to without VAT («≈» while estimated), and «Review order», which opens the order.
import { formatMoney } from '@erplora/ui/components';
import { IonButton, IonIcon } from '@ionic/vue';
import { computed } from 'vue';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { useBusinessMoney } from '../../../../base/frontend/lib/money';
import type { OrderDraft } from '../composables/useOrderDraft';

const props = defineProps<{ draft: OrderDraft }>();
defineEmits<{ review: [] }>();

const { t, locale } = useBaseI18n();
const money = useBusinessMoney();

const count = computed(() => props.draft.items.value.length);
const figures = computed(() => props.draft.figures.value);
const lines = computed(() => {
  const said = t('sales_order.panel.lines', { count: count.value });
  return figures.value.toWeigh ? `${said} · ${t('sales_order.panel.toWeigh', { count: figures.value.toWeigh })}` : said;
});
const total = computed(() => `${figures.value.estimated ? '≈ ' : ''}${formatMoney(figures.value.base, locale.value, money.value)}`);
</script>

<template>
  <footer class="order-bar ep-glass">
    <div class="order-bar__sum">
      <span
        data-testid="sales-order-bar-lines"
        class="order-bar__lines"
      >{{ lines }}</span>
      <span
        data-testid="sales-order-bar-total"
        class="order-bar__total"
      ><strong>{{ total }}</strong> {{ figures.estimated ? $t('sales_order.panel.estimated') : $t('sales_order.panel.withoutVat') }}</span>
    </div>
    <ion-button
      data-testid="sales-order-review"
      :disabled="count === 0"
      aria-haspopup="dialog"
      @click="$emit('review')"
    >
      {{ $t('sales_order.panel.review') }}
      <ion-icon
        slot="end"
        name="chevron-forward"
        aria-hidden="true"
      />
    </ion-button>
  </footer>
</template>

<style scoped>
.order-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin: 8px;
  padding: 8px 8px 8px 16px;
  border-radius: var(--ep-radius-md, 14px);
}

.order-bar__sum {
  display: grid;
  min-width: 0;
}

.order-bar__lines {
  font-size: 0.8125rem;
  color: var(--ep-text-muted, #5f6b7a);
}

.order-bar__total {
  font-size: 0.8125rem;
  color: var(--ep-text-muted, #5f6b7a);
}

.order-bar__total strong {
  font-size: 1.125rem;
  color: var(--ion-text-color, #1d2025);
  font-variant-numeric: tabular-nums;
}

.order-bar ion-button {
  margin: 0;
  min-height: var(--ep-touch-min, 48px);
}
</style>
