<script setup lang="ts">
// Sales orders → New order (SALES_ORDER-F01 to F07, F10, F12): choose the customer, take their order from what they
// usually order or the catalog, review it beside the products (on a tablet or a phone, in a window the bar opens) and
// save it or deliver and invoice it. `?change=<id>` opens a pending order to change it, and keeps it in the address;
// `?repeat=<id>` repeats one.
// Back, while an order is being taken, goes back to choosing the customer and keeps what was put down.
import { FormModal } from '@erplora/ui/components';
import { AppPage, toastSuccess, useUnsavedScreen } from '@erplora/ui/shell';
import { onIonViewDidLeave } from '@ionic/vue';
import { computed, ref } from 'vue';

import { useAppTabs } from '../../../../base/frontend/lib/app-tabs';
import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { useBusinessZone, useWallNow } from '../../../../base/frontend/lib/zone';
import CustomerHeader from '../components/CustomerHeader.vue';
import CustomerPicker from '../components/CustomerPicker.vue';
import DeliverModal from '../components/DeliverModal.vue';
import OrderBar from '../components/OrderBar.vue';
import OrderPanel from '../components/OrderPanel.vue';
import ProductTabs from '../components/ProductTabs.vue';
import TakeLayout from '../components/TakeLayout.vue';
import { useOrderDraft } from '../composables/useOrderDraft';
import { useOrderInAddress } from '../composables/useOrderInAddress';
import { useProducts } from '../composables/useProducts';
import { useTakeOrder } from '../composables/useTakeOrder';
import type { CustomerRow, DeliverIn } from '../../../../frontend/generated/operation-types/sales_order';

const tabs = useAppTabs('sales_order');
const { t } = useBaseI18n();
const zone = useBusinessZone();
const { today } = useWallNow(() => zone.value);

const draft = useOrderDraft(today);
const take = useTakeOrder(draft);
useOrderInAddress(draft, take, (number) => toastSuccess(t('sales_order.products.repeatedOrder', { number })));
// Also while the customer is chosen again: the lines are kept, but the order's panel is off screen.
useUnsavedScreen(draft.unsaved);
// Ionic keeps this page mounted under the screen opened over it, and opening Sales orders again shows this same page.
// Whatever is on it was discarded on the way out, so it is let go once the page is out of sight: back on view, the page
// starts from its address, a new order or the pending one it names, as saved.
onIonViewDidLeave(draft.reset);
const chosen = computed(() => draft.customer.value?.id ?? null);
const products = useProducts(chosen);
const panelOpen = ref(false);
const deliverOpen = ref(false);

const panelTitle = computed(() =>
  draft.editing.value ? t('sales_order.new.editTitle', { number: draft.editing.value.number }) : t('sales_order.panel.title'),
);
const customerName = computed(() => draft.customer.value?.name ?? '');

/** The customer of the order; what was already put down is priced again for them. */
function choose(customer: CustomerRow): void {
  draft.customer.value = customer;
  void take.reprice();
}

/** Back while an order is being taken goes back to choosing the customer, with what was put down. */
function beforeBack(): boolean {
  if (!draft.customer.value || draft.editing.value) return true;
  draft.customer.value = null;
  return false;
}

async function save(): Promise<void> {
  const editing = draft.editing.value;
  const number = await take.save();
  if (!number) return;
  panelOpen.value = false;
  toastSuccess(t(editing ? 'sales_order.panel.updated' : 'sales_order.panel.saved', { number }));
}

function openDelivery(): void {
  take.refusal.value = null;
  deliverOpen.value = true;
}

async function deliver(choice: { payment: DeliverIn['payment']; days: NonNullable<DeliverIn['days']> }): Promise<void> {
  const invoice = await take.deliver(choice);
  if (!invoice) return;
  deliverOpen.value = false;
  panelOpen.value = false;
  toastSuccess(t('sales_order.deliver.issued', { number: invoice }));
}
</script>

<template>
  <AppPage
    :title="$t('sales_order.title')"
    :tabs="tabs"
    :tabs-label="$t('sales_order.tabs.label')"
    :before-back="beforeBack"
    content-layout="fill"
  >
    <!-- The windows go first: Ionic moves a window out of the page once it is presented, and what comes and goes
         below must not be placed beside it. -->
    <FormModal
      v-model:open="panelOpen"
      testid="sales-order-panel-window"
      :title="panelTitle"
      phone-layout="fullscreen"
      readonly
    >
      <OrderPanel
        :draft="draft"
        :customer-name="customerName"
        :today="today"
        :saving="take.saving.value"
        :failure="take.failure.value"
        :unconfirmed="take.unconfirmed.value"
        :pricing="take.pricing.value"
        :pricing-failure="take.pricingFailure.value"
        @save="save"
        @deliver="openDelivery"
        @reprice="take.reprice()"
      />
    </FormModal>
    <DeliverModal
      v-model:open="deliverOpen"
      :draft="draft"
      :customer-name="customerName"
      :number="draft.editing.value?.number ?? ''"
      :today="today"
      :pending="take.delivering.value"
      :error="take.refusal.value"
      @confirm="deliver"
    />
    <CustomerPicker
      v-if="!draft.customer.value"
      @choose="choose"
    />
    <TakeLayout v-else>
      <CustomerHeader
        :customer="draft.customer.value"
        :price-list="products.priceList.value"
        :can-change="!draft.editing.value"
        @change="draft.customer.value = null"
      />
      <ProductTabs
        :products="products"
        :draft="draft"
      />
      <template #aside>
        <OrderPanel
          :draft="draft"
          :customer-name="customerName"
          :today="today"
          :saving="take.saving.value"
          :failure="take.failure.value"
          :unconfirmed="take.unconfirmed.value"
          :pricing="take.pricing.value"
          :pricing-failure="take.pricingFailure.value"
          heading
          @save="save"
          @deliver="openDelivery"
          @reprice="take.reprice()"
        />
      </template>
      <template #bar>
        <OrderBar
          :draft="draft"
          @review="panelOpen = true"
        />
      </template>
    </TakeLayout>
  </AppPage>
</template>
