<script setup lang="ts">
// «Deliver and invoice» (SALES_ORDER-F06, F07): first «Weigh», only with lines sold by weight — the real kilos of each,
// typed with the mark of the Hub's language, and nothing goes on while one is missing —, then how it is paid: on credit with its due date
// (15, 30 or 60 days) or on the spot, in cash or by transfer. The page runs the delivery with what `confirm` says.
import {
  ChoiceButton,
  ChoiceGroup,
  decimalFieldText,
  DecimalInput,
  FormModal,
  type FormModalError,
  formatMoney,
  formatQuantity,
  InlineFeedback,
  TextWithCodes,
} from '@erplora/ui/components';
import { IonButton, IonIcon } from '@ionic/vue';
import { computed, ref, shallowRef, watch } from 'vue';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { useBusinessMoney } from '../../../../base/frontend/lib/money';
import { useUnsavedFormOnOpen } from '../../../../base/frontend/lib/unsaved-changes';
import type { DraftItem, OrderDraft } from '../composables/useOrderDraft';
import { about } from '../lib/estimated';
import { lineAmount } from '../lib/totals';
import type { DeliverIn } from '../../../../frontend/generated/operation-types/sales_order';
import OrderBreakdown from './OrderBreakdown.vue';

const props = withDefaults(
  defineProps<{
    draft: OrderDraft;
    customerName: string;
    /** The order's number, once it has one. */
    number?: string;
    /** Today in the business (YYYY-MM-DD). */
    today: string;
    pending?: boolean;
    error?: FormModalError | null;
    /** The VAT of a line changed since the order was taken: its total is today's, its invoice's. */
    taxChanged?: boolean;
  }>(),
  { number: '', pending: false, error: null, taxChanged: false },
);
const open = defineModel<boolean>('open', { default: false });
const emit = defineEmits<{ confirm: [choice: { payment: DeliverIn['payment']; days: NonNullable<DeliverIn['days']> }] }>();

const { t, locale } = useBaseI18n();
const money = useBusinessMoney();
const step = ref<'weigh' | 'charge'>('charge');
const missing = ref(false);
const typed = ref<Record<string, string>>({});
const payment = ref<DeliverIn['payment']>('credit');
const days = ref<NonNullable<DeliverIn['days']>>(30);

/** Once «Issue invoice» is pressed, the header keeps the order it was pressed for: when the invoice is issued, the page
 *  lets go of the order while Ionic still paints the window leaving. A refusal, or opening it again, says it as it is. */
const asked = shallowRef<{ name: string; number: string; total: number; taxChanged: boolean } | null>(null);
const header = computed(
  () => asked.value ?? { name: props.customerName, number: props.number, total: props.draft.figures.value.total, taxChanged: props.taxChanged },
);
watch(
  () => props.error,
  (error) => {
    if (error) asked.value = null;
  },
);

const weighed = computed(() => props.draft.items.value.filter((item) => item.weighed));
/** Kilos typed that the order could not take (a zero, more than three decimals): closing loses them. The ones it took are
 *  already in the order and stay while its boxes do not change, so closing asks only for these and how it is paid. */
const notTaken = computed(() => weighed.value.filter((item) => item.kilos === null && (typed.value[item.productId] ?? '').trim() !== '').map((item) => item.productId));
const mayClose = useUnsavedFormOnOpen('sales-order-deliver-modal', () => [notTaken.value, payment.value, days.value], open);
const rest = computed(() => props.draft.items.value.filter((item) => !item.weighed));
const toWeigh = computed(() => props.draft.figures.value.toWeigh);
const price = (cents: number) => formatMoney(cents, locale.value, money.value);
const due = computed(() => {
  const day = new Date(`${props.today}T12:00:00Z`);
  day.setUTCDate(day.getUTCDate() + days.value);
  return new Intl.DateTimeFormat(locale.value, { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(day);
});

watch(
  open,
  (isOpen) => {
    if (!isOpen) return;
    asked.value = null;
    step.value = weighed.value.length ? 'weigh' : 'charge';
    missing.value = false;
    payment.value = 'credit';
    days.value = 30;
    typed.value = Object.fromEntries(weighed.value.map((item) => [item.productId, decimalFieldText(item.kilos, locale.value)]));
  },
  { immediate: true },
);

function kilos(item: DraftItem, text: string): void {
  typed.value = { ...typed.value, [item.productId]: text };
  props.draft.setKilos(item.productId, text);
}

function submit(): void {
  if (step.value === 'charge') {
    asked.value = { ...header.value };
    emit('confirm', { payment: payment.value, days: days.value });
    return;
  }
  missing.value = toWeigh.value > 0;
  if (!missing.value) step.value = 'charge';
}

const estimated = (item: DraftItem) => item.kilos === null;
</script>

<template>
  <FormModal
    v-model:open="open"
    testid="sales-order-deliver-modal"
    :can-dismiss="mayClose"
    :title="step === 'weigh' ? $t('sales_order.deliver.weighTitle') : $t('sales_order.deliver.title')"
    :submit-label="step === 'weigh' ? $t('sales_order.deliver.continue') : $t('sales_order.deliver.issue')"
    :cancel-label="$t('sales_order.deliver.cancel')"
    :pending="pending"
    :error="error"
    phone-layout="fullscreen"
    @submit="submit"
  >
    <div class="deliver-modal">
      <p
        data-testid="sales-order-deliver-who"
        class="deliver-modal__who"
      >
        <span><TextWithCodes :text="[header.name || $t('sales_order.deletedCustomer'), header.number].filter(Boolean).join(' · ')" /></span>
        <strong v-if="step === 'charge'">{{ price(header.total) }}</strong>
      </p>

      <template v-if="step === 'weigh'">
        <InlineFeedback
          v-if="missing && toWeigh > 0"
          data-testid="sales-order-weigh-missing"
          answers
          tone="danger"
          role="alert"
        >
          {{ $t('sales_order.deliver.missing', { count: toWeigh }, toWeigh) }}
        </InlineFeedback>
        <div
          v-for="item in weighed"
          :key="item.productId"
          :data-testid="`sales-order-weigh-${item.productId}`"
          class="deliver-modal__weigh"
        >
          <div class="deliver-modal__line">
            <span class="deliver-modal__name">{{ item.name }}</span>
            <span class="deliver-modal__meta">{{ $t('sales_order.deliver.boxesAt', { count: item.boxes, price: price(item.price) }, item.boxes) }}</span>
          </div>
          <strong class="deliver-modal__amount">{{ about(price(lineAmount(item)), estimated(item)) }}</strong>
          <DecimalInput
            :model-value="typed[item.productId] ?? ''"
            :testid="`sales-order-weigh-${item.productId}-kilos`"
            :label="$t('sales_order.deliver.kilos')"
            :helper-text="$t('sales_order.deliver.approx', { kilos: formatQuantity(item.boxes * Number(item.boxWeight ?? 1), locale) })"
            :error-text="missing && estimated(item) ? $t('sales_order.deliver.kilosMissing') : undefined"
            @update:model-value="kilos(item, $event)"
          />
        </div>
        <p
          v-if="rest.length"
          data-testid="sales-order-weigh-rest"
          class="deliver-modal__who"
        >
          <span>{{ $t('sales_order.deliver.rest', { count: rest.length }, rest.length) }}</span>
          <strong>{{ price(rest.reduce((sum, item) => sum + lineAmount(item), 0)) }}</strong>
        </p>
        <OrderBreakdown :figures="draft.figures.value" />
      </template>

      <template v-else>
        <InlineFeedback
          v-if="header.taxChanged"
          data-testid="sales-order-deliver-tax-changed"
          answers
          tone="warning"
        >
          {{ $t('sales_order.taxChanged') }}
        </InlineFeedback>
        <ion-button
          v-if="weighed.length"
          data-testid="sales-order-back-to-weigh"
          class="deliver-modal__back"
          fill="clear"
          :aria-label="t('sales_order.deliver.backToWeigh')"
          :title="t('sales_order.deliver.backToWeigh')"
          @click="step = 'weigh'"
        >
          <ion-icon
            slot="icon-only"
            name="arrow-back-outline"
            aria-hidden="true"
          />
        </ion-button>
        <span class="deliver-modal__label">{{ $t('sales_order.deliver.how') }}</span>
        <ChoiceGroup :label="$t('sales_order.deliver.how')">
          <ChoiceButton
            v-for="option in ['credit', 'cash', 'transfer'] as const"
            :key="option"
            :pressed="payment === option"
            @click="payment = option"
          >
            {{ $t(`sales_order.deliver.${option}`) }}
          </ChoiceButton>
        </ChoiceGroup>
        <template v-if="payment === 'credit'">
          <span class="deliver-modal__label">{{ $t('sales_order.deliver.terms') }}</span>
          <ChoiceGroup :label="$t('sales_order.deliver.terms')">
            <ChoiceButton
              v-for="option in [15, 30, 60] as const"
              :key="option"
              :pressed="days === option"
              @click="days = option"
            >
              {{ $t('sales_order.deliver.days', { count: option }, option) }}
            </ChoiceButton>
            <template #below>
              <p
                data-testid="sales-order-deliver-due"
                class="deliver-modal__due"
              >
                {{ $t('sales_order.deliver.dueOn', { date: due }) }}
              </p>
            </template>
          </ChoiceGroup>
        </template>
      </template>
    </div>
  </FormModal>
</template>

<style scoped>
.deliver-modal {
  display: grid;
  gap: 12px;
}

.deliver-modal__who {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  margin: 0;
  font-variant-numeric: tabular-nums;
}

.deliver-modal__weigh {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 4px 12px;
  padding-block-end: 12px;
  border-block-end: 1px solid var(--ep-border, #d9dde3);
}

/* Brought into view over a phone's keyboard, the field keeps its product's name over it. */
.deliver-modal .deliver-modal__weigh > ion-input {
  grid-column: 1 / -1;
  scroll-margin-top: 4.75rem;
}

.deliver-modal__line {
  display: grid;
  gap: 2px;
  min-width: 0;
}

.deliver-modal__name {
  min-width: 0;
  font-weight: 600;
}

.deliver-modal__meta,
.deliver-modal__label {
  font-size: 0.8125rem;
  color: var(--ep-text-muted, #5f6b7a);
}

.deliver-modal__amount {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.deliver-modal__back {
  justify-self: start;
  margin: 0;
}

.deliver-modal__due {
  margin: 0;
  font-size: 0.875rem;
}
</style>
