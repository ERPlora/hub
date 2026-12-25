<script setup lang="ts">
// The foot of the check: the «Check discount» row when the check has one (its percentage and what it
// takes off, as the server's preview says), with prices without VAT the tax the total adds to the lines, «Total» — the preview's, a dash while it is on its way —,
// the ticket-discount button (only where discounts are allowed), the printer («Print bill») and Charge: the cash icon
// and what it charges, named «Charge · <total>» — with lines marked, what they come to, named «Charge N lines · <it>»
// (SALE-F22), while «Total» stays the whole check; while the business has not said its money, every amount is a dash,
// as while an amount is on its way (hub#936). A valuation refusal is said in the server's words, never left as an
// unexplained dash. An empty check can do none of it. When something is missing (a required customer), Charge looks
// blocked and says why, but still takes the tap: the page answers it. Whoever may not charge has no Charge.
import { InlineFeedback } from '@erplora/ui/components';
import { HubIcon, useSession, vNativeAria } from '@erplora/ui/shell';
import { IonButton } from '@ionic/vue';
import { computed } from 'vue';

import { useLocale, useT } from '../../composables/useT';
import { formatMoney, formatPercent, signedMoney, useBusinessMoney } from '../../lib/format';

const props = defineProps<{
  hasLines: boolean;
  /** The preview's total; `undefined` while it is on its way. */
  total: number | undefined;
  /** How many lines are marked to charge apart; 0 charges the whole check. */
  markedLines?: number;
  /** What the marked lines come to (their own preview's total); `undefined` while it is on its way. */
  markedTotal?: number;
  /** Why the server could not value the check; `null` when its preview is valid or pending. */
  previewError?: string | null;
  /** The check's ticket discount: percentage and fixed amount. */
  discountPercent: string;
  discountAmount: number;
  /** What the ticket discount takes off (the preview's `ticket_discount_amount`). */
  ticketDiscount: number;
  /** With prices without VAT, the tax the total adds to the lines, by its name; `null` when the prices include it. */
  taxAdded?: { label: string; amount: number } | null;
  allowDiscounts: boolean;
  /** Why Charge cannot go on yet; `null` when it can. */
  blockedReason: string | null;
}>();
const emit = defineEmits<{ discount: []; prebill: []; charge: [] }>();

const t = useT();
const locale = useLocale();
const business = useBusinessMoney();
const session = useSession();

const hasDiscount = computed(() => Number(props.discountPercent) > 0 || props.discountAmount > 0);
const money = (cents: number | undefined) => formatMoney(cents, locale.value, business.value);
const totalText = computed(() => money(props.total));
/** What Charge charges: the marked lines, or the whole check. */
const chargeAmount = computed(() => (props.markedLines ? money(props.markedTotal) : totalText.value));
const chargeLabel = computed(() => {
  const n = props.markedLines ?? 0;
  const amount = chargeAmount.value;
  if (!n) return t('sale.pos.chargeAmount', { amount });
  return t('sale.pos.chargeLines', { n, amount });
});
const discountLabel = computed(() => {
  const percent = Number(props.discountPercent) > 0 ? ` −${formatPercent(props.discountPercent, locale.value)}` : '';
  return `${t('sale.pos.discountTicket')}${percent}`;
});
</script>

<template>
  <div class="pos-foot">
    <InlineFeedback
      v-if="previewError"
      tone="danger"
      data-testid="pos-preview-error"
    >
      {{ previewError }}
    </InlineFeedback>
    <div
      v-if="hasDiscount"
      class="pos-foot__row pos-foot__discount"
      data-testid="pos-ticket-discount-row"
    >
      <span>{{ discountLabel }}</span>
      <span>{{ signedMoney('−', ticketDiscount, locale, business) }}</span>
    </div>
    <div
      v-if="taxAdded"
      class="pos-foot__row pos-foot__tax"
      data-testid="pos-tax-row"
    >
      <span>{{ taxAdded.label }}</span>
      <span>{{ money(taxAdded.amount) }}</span>
    </div>
    <div class="pos-foot__total">
      <span>{{ $t('sale.pos.total') }}</span>
      <b data-testid="pos-total">{{ totalText }}</b>
    </div>
    <div class="pos-foot__actions">
      <ion-button
        v-if="allowDiscounts"
        fill="outline"
        class="pos-foot__square"
        :class="{ 'pos-foot__square--warning': hasDiscount }"
        data-testid="pos-ticket-discount"
        :disabled="!hasLines"
        :title="$t('sale.pos.discountTicket')"
        :aria-label="$t('sale.pos.discountTicket')"
        @click="emit('discount')"
      >
        <HubIcon
          slot="icon-only"
          :name="hasDiscount ? 'ion:pricetag' : 'ion:pricetag-outline'"
        />
      </ion-button>
      <ion-button
        fill="outline"
        class="pos-foot__square"
        data-testid="pos-prebill"
        :disabled="!hasLines"
        :title="$t('sale.pos.printPrebill')"
        :aria-label="$t('sale.pos.printPrebill')"
        @click="emit('prebill')"
      >
        <HubIcon
          slot="icon-only"
          name="ion:receipt-outline"
        />
      </ion-button>
      <ion-button
        v-if="session.can('sale.take_payment')"
        v-native-aria="{ 'aria-disabled': blockedReason ? 'true' : undefined }"
        class="pos-charge"
        :class="{ 'pos-charge--blocked': !!blockedReason }"
        data-testid="pos-charge"
        :disabled="!hasLines"
        :aria-label="chargeLabel"
        :title="blockedReason ?? chargeLabel"
        @click="emit('charge')"
      >
        <HubIcon
          slot="start"
          name="ion:cash-outline"
        />
        {{ chargeAmount }}
      </ion-button>
    </div>
  </div>
</template>

<style scoped>
.pos-foot {
  padding: 0.62rem 0.72rem 0.7rem;
  background: var(--ion-card-background);
  border-top: 1px solid var(--ep-border);
}
.pos-foot__row {
  display: flex;
  justify-content: space-between;
  margin: 0.1rem 0;
  font-size: 0.9rem;
}
.pos-foot__discount {
  color: var(--ep-warning-text);
}
.pos-foot__tax {
  color: var(--ion-color-medium, #8b897f);
}
.pos-foot__tax span:last-child {
  font-variant-numeric: tabular-nums;
  color: var(--ion-text-color, #1c1b18);
}
.pos-foot__total {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin: 0.1rem 0 0.65rem;
  font-size: 0.78rem;
  color: var(--ion-color-medium, #8b897f);
}
.pos-foot__total b {
  font-size: 1.55rem;
  font-variant-numeric: tabular-nums;
  color: var(--ion-text-color, #1c1b18);
}
.pos-foot__actions {
  display: flex;
  gap: 0.5rem;
}
.pos-foot__square {
  flex: none;
  width: 3.25rem;
  min-height: var(--ep-touch-min);
  margin: 0;
}
.pos-foot__square--warning {
  --color: var(--ep-warning-text);
  --border-color: var(--ion-color-warning, #ffc409);
}
.pos-charge {
  flex: 1;
  min-height: var(--ep-touch-min);
  margin: 0;
  font-size: 0.98rem;
  font-weight: 700;
  text-transform: none;
  --border-radius: 12px;
  --box-shadow: var(--ep-shadow-sm);
}
.pos-charge--blocked {
  --background: var(--ion-color-medium, #92949c);
  --background-activated: var(--ion-color-medium-shade, #808289);
  --background-focused: var(--ion-color-medium-shade, #808289);
  opacity: 0.75;
}
/* A phone on its side: the total beside the buttons where they fit, so that its 69 px instead of 119 leave the lines in
   view between the tabs and the foot (hub#800). Narrower, as in a low phone upright, each keeps its own row. */
@media (max-height: 500px) {
  .pos-foot {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.25rem 0.75rem;
  }
  .pos-foot__discount {
    flex: 1 0 100%;
    margin: 0;
  }
  .pos-foot__total {
    flex: 1 0 auto;
    gap: 0.5rem;
    margin: 0;
  }
  .pos-foot__actions {
    flex: 99 1 20rem;
  }
}
</style>
