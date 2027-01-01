<script setup lang="ts">
// Whom the order is for (SALES_ORDER-F01): the customer, their tax ID, the price list that prices them and what they
// owe; a red notice when they have overdue invoices; and the icon button that goes back to choose another, which a pending
// order being changed does not have: it stays with its customer.
import { formatMoney, InlineFeedback } from '@erplora/ui/components';
import { IonButton, IonIcon } from '@ionic/vue';
import { computed } from 'vue';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { useBusinessMoney } from '../../../../base/frontend/lib/money';
import type { CustomerRow } from '../../../../frontend/generated/operation-types/sales_order';

const props = withDefaults(defineProps<{ customer: CustomerRow; priceList: string | null; canChange?: boolean }>(), { canChange: true });
defineEmits<{ change: [] }>();

const { t, locale } = useBaseI18n();
const money = useBusinessMoney();
const amount = (cents: number) => formatMoney(cents, locale.value, money.value);

const chips = computed(() => [
  props.customer.tax_id,
  props.priceList ?? '',
  props.customer.owed ? t('sales_order.header.owed', { amount: amount(props.customer.owed) }) : '',
].filter(Boolean));
const overdue = computed(() => props.customer.overdue_count ?? 0);
</script>

<template>
  <header class="customer-header">
    <div class="customer-header__row">
      <span
        class="customer-header__tile ep-icon-tile"
        aria-hidden="true"
      >
        <ion-icon name="storefront-outline" />
      </span>
      <div class="customer-header__who">
        <h2
          data-testid="sales-order-customer-name"
          class="customer-header__name"
        >
          {{ customer.name }}
        </h2>
        <div class="customer-header__chips">
          <span
            v-for="chip in chips"
            :key="chip"
            data-testid="sales-order-customer-chip"
            class="customer-header__chip"
          >{{ chip }}</span>
        </div>
      </div>
      <ion-button
        v-if="canChange"
        data-testid="sales-order-change-customer"
        fill="clear"
        :aria-label="$t('sales_order.header.changeCustomer')"
        :title="$t('sales_order.header.changeCustomer')"
        @click="$emit('change')"
      >
        <ion-icon
          slot="icon-only"
          name="swap-horizontal-outline"
          aria-hidden="true"
        />
      </ion-button>
    </div>
    <InlineFeedback
      v-if="overdue > 0"
      data-testid="sales-order-customer-overdue"
      tone="danger"
      role="alert"
    >
      {{ $t('sales_order.header.overdue', { count: overdue, amount: amount(customer.overdue ?? 0) }, overdue) }}
    </InlineFeedback>
  </header>
</template>

<style scoped>
.customer-header {
  display: grid;
  gap: 8px;
  padding: 12px;
  border-block-end: 1px solid var(--ep-border, #d9dde3);
  background: var(--ion-background-color, #fff);
}

.customer-header__row {
  display: flex;
  align-items: center;
  gap: 12px;
}

.customer-header__who {
  display: grid;
  gap: 4px;
  min-width: 0;
  flex: 1;
}

.customer-header__name {
  margin: 0;
  font-size: 1.0625rem;
  font-weight: 700;
  overflow-wrap: anywhere;
}

.customer-header__chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.customer-header__chip {
  padding: 2px 8px;
  border-radius: 999px;
  background: var(--ep-surface-muted, #f5f6f8);
  font-size: 0.8125rem;
  font-variant-numeric: tabular-nums;
}
</style>
