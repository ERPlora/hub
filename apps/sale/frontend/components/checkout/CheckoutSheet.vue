<script setup lang="ts">
// The charge sheet the till opens with «Charge» (WORKBOOK «Pantallas · Cobro», SALE-F01–F06, F22):
//   <CheckoutSheet v-model:open="charging" :order-id="orderId" :line-ids="markedLineIds"
//                  :order-version="order.version" :customer="customer" :staff-id="staffId" :read-customer="readCustomer"
//                  @charged="onCharged" @done="onDone" />
// An `ion-modal`: from 821 px a centred 46rem card in two columns; below, a full-width sheet from the
// bottom (the old `.pay-sheet`). Its content (CheckoutPanel) is mounted only while it is shown, and anew
// on each opening: nothing is read while it is closed, and every opening is a new attempt with its own
// key. The ✕, the backdrop and Escape close it, never while charging; while it holds payments taken in a split, they
// and Android's Back ask «Discard changes?» first, since closing throws them away. A charge hands the
// sale to the till at once (`charged`) with the lines it charged — frozen when the sheet opened; none = the
// whole check —, also when it was the lookup of a lost answer that found it. The sheet closes (`done`) once the steps
// of other apps have recorded their part, a tip for one; until then it stays on the check it charged, which the till
// has already let go. While it is open a new notice of the
// action center does not come as a card over it: the bell only pulses.
import { useQuietActionNotices } from '@erplora/ui/shell';
import { IonModal } from '@ionic/vue';
import { computed, shallowRef, watch } from 'vue';

import { useSheetWaysOut, useUnsavedChanges } from '../../../../../base/frontend/lib/unsaved-changes';
import type { CustomerSnapshot } from '../../../../customer/frontend/components/CustomerSearch.vue';
import type { SaleOut } from '../../../../../frontend/generated/operation-types/sale';
import { useT } from '../../composables/useT';
import CheckoutPanel from './CheckoutPanel.vue';

const props = withDefaults(
  defineProps<{
    orderId: string;
    /** The lines marked to pay on their own; empty = the whole check. */
    lineIds?: readonly string[];
    /** The check's version the till shows: a newer one refuses the charge (`sale.order_changed`). */
    orderVersion: number;
    customer?: CustomerSnapshot | null;
    staffId?: string | null;
    /** Reads the check's customer again into `customer`; `false` when she could not be read. */
    readCustomer: () => Promise<boolean>;
  }>(),
  { lineIds: () => [], customer: null, staffId: null },
);

const open = defineModel<boolean>('open', { default: false });
useQuietActionNotices(open);

const emit = defineEmits<{ charged: [sale: SaleOut, lineIds: readonly string[]]; done: [sale: SaleOut] }>();

/** The check of the charge already made, kept because the till shows another one, or none, from then on. */
const chargedCheck = shallowRef<typeof props | null>(null);
const check = computed(() => chargedCheck.value ?? props);

/** The content stays until the sheet has finished leaving, so it does not empty while it slides away. */
const shown = shallowRef(false);
/** One per opening: a fresh panel, so a fresh attempt. */
const opening = shallowRef(0);
const busy = shallowRef(false);
const holding = shallowRef(false);
const t = useT();
const { canDismiss, close } = useSheetWaysOut(
  useUnsavedChanges('sale-checkout-modal', holding, () => t('sale.checkout.discardPayments')),
  open,
);

watch(
  open,
  (isOpen) => {
    if (!isOpen) return;
    chargedCheck.value = null;
    opening.value += 1;
    shown.value = true;
  },
  { immediate: true },
);

/** Gone: closed from here, by the till, or by Ionic itself (backdrop, Escape, hardware back). */
function onDidDismiss(): void {
  shown.value = false;
  busy.value = false;
  holding.value = false;
  open.value = false;
}

function onCharged(sale: SaleOut, lineIds: readonly string[]): void {
  chargedCheck.value = { ...props };
  emit('charged', sale, lineIds);
}

function onDone(sale: SaleOut): void {
  emit('done', sale);
  open.value = false;
}
</script>

<template>
  <ion-modal
    class="sale-checkout-modal"
    data-testid="sale-checkout-modal"
    :is-open="open"
    :backdrop-dismiss="!busy"
    :can-dismiss="canDismiss"
    :aria-label="$t('sale.checkout.title')"
    @did-dismiss="onDidDismiss"
  >
    <CheckoutPanel
      v-if="shown"
      :key="opening"
      :order-id="check.orderId"
      :line-ids="check.lineIds"
      :order-version="check.orderVersion"
      :customer="check.customer"
      :staff-id="check.staffId"
      :read-customer="readCustomer"
      @charged="onCharged"
      @done="onDone"
      @close="close"
      @leave="open = false"
      @busy="busy = $event"
      @holding="holding = $event"
    />
  </ion-modal>
</template>

<style>
/* Not scoped: Ionic moves the modal under ion-app and wraps its content (`.ion-delegate-host`). Every rule
   hangs from `ion-modal.sale-checkout-modal`, so nothing leaks out. */
ion-modal.sale-checkout-modal {
  --width: min(calc(100% - 32px), 46rem);
  --height: auto;
  --max-height: calc(100% - 32px);
  --border-radius: var(--ep-radius-lg, 16px);
  --box-shadow: var(--ep-shadow-modal);
}

/* As tall as its content up to the window's cap: Ionic's own column (`.ion-page`), which the panel shrinks into and
   scrolls inside. */
ion-modal.sale-checkout-modal::part(content),
ion-modal.sale-checkout-modal .ion-delegate-host {
  display: flex;
  flex-direction: column;
  min-height: 0;
}

ion-modal.sale-checkout-modal .sale-checkout {
  min-height: 0;
}

:root.ion-palette-dark ion-modal.sale-checkout-modal {
  --ion-backdrop-opacity: 0.6;
}

:root.ion-palette-dark ion-modal.sale-checkout-modal::part(content) {
  border: 1px solid var(--ion-border-color, #26282e);
}

/* Below 821 px two columns do not fit: a full-width sheet from the bottom, rounded on top only. */
@media (max-width: 820px) {
  ion-modal.sale-checkout-modal {
    --width: 100%;
    --max-height: calc(100% - var(--ion-safe-area-top, 0px) - 12px);
    --border-radius: var(--ep-radius-lg, 16px) var(--ep-radius-lg, 16px) 0 0;
    align-items: flex-end;
  }
}
</style>
