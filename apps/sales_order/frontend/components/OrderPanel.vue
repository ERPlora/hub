<script setup lang="ts">
// The order on screen (SALES_ORDER-F04 to F06): its lines, the delivery day (not before today) and the note, what it
// adds up to, and «Save order» or «Deliver and invoice». If saving fails, or its answer is lost, the order stays as it is
// with «Retry»; while its lines are priced for the customer chosen instead, or if that failed (with «Retry»), it cannot be
// saved.
// While it has something not saved, leaving the screen asks first. While a discount is refused, neither goes on: the
// person is taken to that discount instead.
import { DateField, EmptyState, InlineFeedback, TextWithCodes } from '@erplora/ui/components';
import { useUnsavedScreen } from '@erplora/ui/shell';
import { IonButton, IonSpinner, IonTextarea } from '@ionic/vue';
import { computed, useTemplateRef } from 'vue';

import { useMayDeliver } from '../composables/useMayDeliver';
import type { OrderDraft } from '../composables/useOrderDraft';
import OrderBreakdown from './OrderBreakdown.vue';
import OrderLines from './OrderLines.vue';

const props = withDefaults(
  defineProps<{
    draft: OrderDraft;
    customerName: string;
    /** Today in the business (YYYY-MM-DD): the first day it can be delivered. */
    today: string;
    /** Its own title, beside the products; in a window, the window's. */
    heading?: boolean;
    saving?: boolean;
    failure?: string | null;
    /** The last save never heard back: `failure` says that it could not be confirmed, not that it failed. */
    unconfirmed?: boolean;
    /** Its lines, priced for the customer on screen: `loading` while they are read again for another one. */
    pricing?: 'ready' | 'loading' | 'error';
    pricingFailure?: string | null;
  }>(),
  { heading: false, saving: false, failure: null, unconfirmed: false, pricing: 'ready', pricingFailure: null },
);
const emit = defineEmits<{ save: []; deliver: []; reprice: [] }>();
useUnsavedScreen(props.draft.unsaved);

const mayDeliver = useMayDeliver();
const empty = computed(() => props.draft.items.value.length === 0);
const held = computed(() => empty.value || props.saving || props.pricing !== 'ready');
/** What its window starts on (`data-autofocus`): the first notice it has to say, above the lines and out of view on a
 *  phone if it started on them, or else the lines. */
const opensOn = computed(() => (props.failure ? 'failure' : props.pricing === 'error' ? 'prices' : 'lines'));
const lines = useTemplateRef<InstanceType<typeof OrderLines>>('lines');

function unlessRefused(then: () => void): void {
  const refused = props.draft.refusedLine.value;
  if (refused) lines.value?.reveal(refused);
  else then();
}
</script>

<template>
  <section class="order-panel">
    <header
      v-if="heading"
      class="order-panel__head"
    >
      <h2
        data-testid="sales-order-panel-title"
        class="order-panel__title"
      >
        <TextWithCodes :text="draft.editing.value ? $t('sales_order.new.editTitle', { number: draft.editing.value.number }) : $t('sales_order.panel.title')" />
      </h2>
      <span
        data-testid="sales-order-panel-customer"
        class="order-panel__customer"
      >{{ customerName }}</span>
    </header>
    <div class="order-panel__body">
      <InlineFeedback
        v-if="failure"
        data-testid="sales-order-save-failed"
        tone="danger"
        answers
        role="alert"
        :data-autofocus="opensOn === 'failure' || undefined"
        tabindex="-1"
        :heading="unconfirmed ? undefined : $t('sales_order.panel.saveFailed')"
      >
        {{ failure }}
        <template #actions>
          <ion-button
            data-testid="sales-order-save-retry"
            fill="outline"
            size="small"
            :disabled="saving"
            @click="unlessRefused(() => emit('save'))"
          >
            {{ $t('sales_order.retry') }}
          </ion-button>
        </template>
      </InlineFeedback>
      <InlineFeedback
        v-if="pricing === 'error'"
        data-testid="sales-order-prices-failed"
        tone="danger"
        role="alert"
        :data-autofocus="opensOn === 'prices' || undefined"
        tabindex="-1"
        :heading="$t('sales_order.panel.pricesFailed')"
      >
        {{ pricingFailure }}
        <template #actions>
          <ion-button
            data-testid="sales-order-prices-retry"
            fill="outline"
            size="small"
            @click="$emit('reprice')"
          >
            {{ $t('sales_order.retry') }}
          </ion-button>
        </template>
      </InlineFeedback>
      <EmptyState
        v-if="empty"
        icon="document-text-outline"
        :heading="$t('sales_order.panel.empty')"
      />
      <template v-else>
        <!-- The window opens on the lines, not in the boxes of the first one: a phone would raise its keyboard over them. -->
        <OrderLines
          ref="lines"
          :draft="draft"
          :data-autofocus="opensOn === 'lines' || undefined"
          tabindex="-1"
          data-testid="sales-order-lines"
        />
        <DateField
          :model-value="draft.delivery.value"
          testid="sales-order-delivery"
          name="delivery_date"
          :label="$t('sales_order.panel.delivery')"
          :min="today"
          required
          @update:model-value="draft.setDelivery($event)"
        />
        <ion-textarea
          :model-value="draft.note.value"
          data-testid="sales-order-note"
          :label="$t('sales_order.panel.note')"
          label-placement="floating"
          fill="outline"
          mode="md"
          :auto-grow="true"
          :rows="2"
          :maxlength="2000"
          @update:model-value="draft.setNote(String($event ?? ''))"
        />
      </template>
    </div>
    <footer class="order-panel__foot">
      <OrderBreakdown
        v-if="!empty"
        :figures="draft.figures.value"
      />
      <div class="order-panel__actions">
        <ion-button
          data-testid="sales-order-save"
          fill="outline"
          :disabled="held"
          @click="unlessRefused(() => emit('save'))"
        >
          <ion-spinner
            v-if="saving"
            slot="start"
            name="crescent"
          />
          {{ $t('sales_order.panel.save') }}
        </ion-button>
        <ion-button
          v-if="mayDeliver"
          data-testid="sales-order-deliver"
          :disabled="held"
          @click="unlessRefused(() => emit('deliver'))"
        >
          {{ $t('sales_order.panel.deliver') }}
        </ion-button>
      </div>
    </footer>
  </section>
</template>

<style scoped>
.order-panel {
  display: grid;
  grid-template-rows: auto 1fr auto;
  min-height: 0;
  height: 100%;
}

/* Its window on a tablet, which grows with the order: OrderLines goes by the height the keyboard leaves the screen. */
:global(ion-modal:has(.order-panel)) {
  container-type: size;
}

/* The window that fills a phone. Too low for a line over the figures and the buttons, as the keyboard leaves it, all of
   it scrolls together (also in OrderLines); taller, they stay at its foot. The lowest phone with no keyboard, at the
   largest interface size, leaves the panel 25 rem. */
@media (max-width: 639.98px) {
  .order-panel {
    container: order-panel / size;
    overflow-y: auto;
  }
}

.order-panel__head {
  display: grid;
  gap: 2px;
  padding: 12px 16px 8px;
}

.order-panel__title {
  margin: 0;
  font-size: 1.0625rem;
  font-weight: 700;
}

.order-panel__customer {
  font-size: 0.8125rem;
  color: var(--ep-text-muted, #5f6b7a);
}

.order-panel__body {
  display: grid;
  gap: 12px;
  align-content: start;
  min-height: 0;
  overflow-y: auto;
  padding: 0 16px 12px;
}

@container order-panel (max-height: 24.5rem) {
  .order-panel__body {
    min-height: auto;
    overflow: visible;
  }
}

.order-panel__foot {
  display: grid;
  gap: 12px;
  padding: 12px 16px;
  border-block-start: 1px solid var(--ep-border, #d9dde3);
}

.order-panel__actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.order-panel__actions ion-button {
  margin: 0;
  min-height: var(--ep-touch-min, 48px);
}
</style>
