<script setup lang="ts">
// PRICING-F07, F08: «New price» picks Product or Service (Service only while Services is on and the person
// reads its services), the article (searched in Inventory or in Services, by name or SKU), From quantity (1 by
// default, in the product's unit) and Price (typed as a person does); «Add» needs an article and a price. A row's
// Edit opens «Editing price — {name}» with its quantity and price, and «Save» sends only what changed. Refusals
// stay in the dialog, under their field. What is required and the quantity a new price starts from are the model's of
// `pricing.price_item.add` (`base.operation.form`), also for an edit, which changes the same two data of the price it made.
// The price is typed in the list's `currency`; the catalog prices beside the articles, in the business's.
import { Combo, type ComboOption, DecimalInput, FormModal, missingOf, moneyFieldText, MoneyInput, parseMoney, useOperationForm } from '@erplora/ui/components';
import { useCommand, useLiveClient } from '@erplora/ui/sdk';
import { IonLabel, IonSegment, IonSegmentButton } from '@ionic/vue';
import { computed, ref, watch } from 'vue';

import { useUnsavedFormOnOpen } from '../../../../base/frontend/lib/unsaved-changes';
import { useAppOn } from '../../../../base/frontend/lib/use-app-on';

import { useLocale, useT } from '../composables/useT';
import { listMoney, quantityFieldText, sentQuantity, useBusinessMoney } from '../lib/format';
import { searchProducts, searchServices } from '../lib/pickers';
import type { Kind } from '../operations/fields';
import type { PriceItemIn, PriceItemOut, PriceItemPatchIn } from '../operations/prices';

const props = withDefaults(defineProps<{ priceListId: string; currency?: string; item?: PriceItemOut | null }>(), {
  currency: undefined,
  item: null,
});
const open = defineModel<boolean>('open', { default: false });

interface Form {
  kind: Kind;
  article: ComboOption | null;
  quantity: string;
  price: string;
}

const t = useT();
const locale = useLocale();
const client = useLiveClient();
const business = useBusinessMoney();
const servicesOn = useAppOn('service', 'service.view_service');
/** The list's prices: its currency, two decimals. */
const money = computed(() => listMoney(props.currency));
const search = computed(() =>
  form.value.kind === 'product' ? searchProducts(client, locale.value, business.value) : searchServices(client, locale.value, business.value),
);
const addition = useCommand('pricing.price_item.add');
const added = useOperationForm('pricing.price_item.add');
const update = useCommand('pricing.price_item.update');
const pending = computed(() => addition.pending.value || update.pending.value);
const error = computed(() => (props.item ? update.error.value : addition.error.value));
const title = computed(() =>
  props.item ? t('pricing.items.form.titleEdit', { name: props.item.name }) : t('pricing.items.form.titleNew'),
);

function blank(): Form {
  const from = added.rules.value.blank().min_quantity;
  return { kind: 'product', article: null, quantity: from ? quantityFieldText(String(from), locale.value) : '', price: '' };
}

const form = ref<Form>(blank());
/** What the window opened with, to tell whether the person has touched it. */
let startedWith = '';
const tried = ref(false);
/** The price as the server takes it, in minor units of the list's money; `null` while it is none (the field says why). */
const cents = computed(() => {
  const read = parseMoney(form.value.price, { money: money.value });
  return read.ok ? read.cents : null;
});

watch(
  () => [open.value, props.item?.id] as const,
  ([isOpen]) => {
    if (!isOpen) return;
    const item = props.item;
    form.value = item
      ? { kind: item.kind, article: null, quantity: quantityFieldText(item.min_quantity, locale.value), price: moneyFieldText(item.price, locale.value, money.value) }
      : blank();
    startedWith = JSON.stringify(form.value);
    tried.value = false;
    addition.error.value = null;
    update.error.value = null;
  },
  { immediate: true },
);

// Opened before the model of a new price arrived: it starts again with what a new one starts with, while untouched.
watch(added.model, (now, before) => {
  if (!open.value || !now || before || props.item || JSON.stringify(form.value) !== startedWith) return;
  form.value = blank();
});

const quantity = computed(() => sentQuantity(form.value.quantity, locale.value));

/** What «Save» marks: the article of a new price, one of the two the window names by its type, and what the model
 *  requires of its quantity and its price. */
const missing = computed(() => ({
  ...missingOf({ [`${form.value.kind}_id`]: props.item || form.value.article }),
  ...added.rules.value.missing({ min_quantity: form.value.quantity, price: form.value.price }),
}));

function setKind(kind: Kind): void {
  if (kind !== form.value.kind) form.value = { ...form.value, kind, article: null };
}

function newPrice(): PriceItemIn {
  const f = form.value;
  const article = f.kind === 'product' ? { product_id: f.article!.id } : { service_id: f.article!.id };
  return { price_list_id: props.priceListId, ...article, min_quantity: quantity.value!, price: cents.value! };
}

function patch(item: PriceItemOut): PriceItemPatchIn {
  const out: PriceItemPatchIn = { id: item.id };
  if (cents.value !== item.price) out.price = cents.value!;
  if (Number(quantity.value) !== Number(item.min_quantity)) out.min_quantity = quantity.value!;
  return out;
}

async function save(): Promise<void> {
  tried.value = true;
  if (cents.value === null || quantity.value === null) return; // Its field says why.
  try {
    if (props.item) await update.run(patch(props.item));
    else await addition.run(newPrice());
  } catch {
    return; // The dialog paints the error; what was typed stays.
  }
  open.value = false;
}

const canDismiss = useUnsavedFormOnOpen('pricing-item-form', form, () => open.value && !!added.model.value);
</script>

<template>
  <FormModal
    v-model:open="open"
    :can-dismiss="canDismiss"
    testid="pricing-item-form"
    :copy-link="!!item"
    :phone-layout="item ? 'fullscreen' : 'sheet'"
    :title="title"
    :submit-label="item ? $t('pricing.items.form.save') : $t('pricing.items.form.add')"
    :pending="pending"
    :error="error"
    :ranges="[[`${form.kind}_id`, 'min_quantity']]"
    :missing="missing"
    @submit="save"
  >
    <template #default="{ fieldErrors }">
      <div class="pricing-form">
        <template v-if="!item">
          <ion-segment
            v-if="servicesOn"
            data-testid="pricing-item-form-kind"
            :value="form.kind"
            :aria-label="t('pricing.items.form.kind')"
            @ion-change="setKind($event.detail.value === 'service' ? 'service' : 'product')"
          >
            <ion-segment-button value="product">
              <ion-label>{{ t('pricing.items.form.product') }}</ion-label>
            </ion-segment-button>
            <ion-segment-button value="service">
              <ion-label>{{ t('pricing.items.form.service') }}</ion-label>
            </ion-segment-button>
          </ion-segment>
          <Combo
            :key="form.kind"
            testid="pricing-item-form-article"
            :name="`${form.kind}_id`"
            :model-value="form.article"
            :search="search"
            :label="form.kind === 'product' ? t('pricing.items.form.product') : t('pricing.items.form.service')"
            :placeholder="form.kind === 'product' ? t('pricing.items.form.pickProduct') : t('pricing.items.form.pickService')"
            :clearable="false"
            :error-text="fieldErrors.product || fieldErrors.product_id || fieldErrors.service || fieldErrors.service_id"
            @update:model-value="form = { ...form, article: $event }"
          />
        </template>
        <DecimalInput
          thousands
          testid="pricing-item-form-min_quantity"
          name="min_quantity"
          :model-value="form.quantity"
          :label="$t('pricing.items.form.minQuantity')"
          :helper-text="$t('pricing.items.form.minQuantityHelper')"
          :error-text="fieldErrors.min_quantity"
          :show-error="tried"
          @update:model-value="form = { ...form, quantity: $event }"
        />
        <MoneyInput
          testid="pricing-item-form-price"
          name="price"
          :model-value="form.price"
          :money="money"
          :label="t('pricing.items.form.price')"
          :error-text="fieldErrors.price"
          :show-error="tried"
          @update:model-value="form = { ...form, price: $event }"
        />
      </div>
    </template>
  </FormModal>
</template>

<style scoped>
.pricing-form {
  display: grid;
  gap: 14px;
}
</style>
