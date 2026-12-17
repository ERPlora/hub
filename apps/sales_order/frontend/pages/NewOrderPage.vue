<script setup lang="ts">
// Sales orders → New order (SALES_ORDER-F01 to F07, F10, F12): choose the customer, take their order from what they
// usually order or the catalog, review it beside the products (on a tablet or a phone, in a window the bar opens) and
// save it or deliver and invoice it. `?change=<id>` opens a pending order to change it; `?repeat=<id>` repeats one.
// Back, while an order is being taken, goes back to choosing the customer and keeps what was put down.
import { FormModal } from '@erplora/ui/components';
import { AppPage, toastSuccess, useUnsavedScreen } from '@erplora/ui/shell';
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import { useAppTabs } from '../../../../base/frontend/lib/app-tabs';
import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { todayIn, useBusinessZone } from '../../../../base/frontend/lib/zone';
import CustomerHeader from '../components/CustomerHeader.vue';
import CustomerPicker from '../components/CustomerPicker.vue';
import DeliverModal from '../components/DeliverModal.vue';
import OrderBar from '../components/OrderBar.vue';
import OrderPanel from '../components/OrderPanel.vue';
import ProductTabs from '../components/ProductTabs.vue';
import TakeLayout from '../components/TakeLayout.vue';
import { useOrderDraft } from '../composables/useOrderDraft';
import { useProducts } from '../composables/useProducts';
import { useTakeOrder } from '../composables/useTakeOrder';
import type { CustomerRow, Payment, Terms } from '../operations';

const tabs = useAppTabs('sales_order');
const { t } = useBaseI18n();
const route = useRoute();
const router = useRouter();
const zone = useBusinessZone();
const today = computed(() => todayIn(zone.value));

const draft = useOrderDraft(today.value);
const take = useTakeOrder(draft);
// Also while the customer is chosen again: the lines are kept, but the order's panel is off screen.
useUnsavedScreen(draft.unsaved);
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

async function deliver(choice: { payment: Payment; days: Terms }): Promise<void> {
  const invoice = await take.deliver(choice);
  if (!invoice) return;
  deliverOpen.value = false;
  panelOpen.value = false;
  toastSuccess(t('sales_order.deliver.issued', { number: invoice }));
}

/** An order to change or to repeat, as the list opens it; the address forgets it once it is on screen. */
watch(
  () => [route.query.change, route.query.repeat],
  async ([change, repeat]) => {
    if (typeof change === 'string' && change) await take.change(change);
    else if (typeof repeat === 'string' && repeat) {
      const number = await take.repeat(repeat);
      if (number) toastSuccess(t('sales_order.products.repeatedOrder', { number }));
    } else return;
    await router.replace({ path: route.path });
  },
  { immediate: true },
);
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
        :pricing="take.pricing.value"
        :pricing-failure="take.pricingFailure.value"
        @save="save"
        @deliver="deliverOpen = true"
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
          :pricing="take.pricing.value"
          :pricing-failure="take.pricingFailure.value"
          heading
          @save="save"
          @deliver="deliverOpen = true"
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
