<script setup lang="ts">
// COMBO-F02, F03: the old menu panel as a dialog. «New menu» asks for Name, Kitchen name, «Closed price
// (PLN)» (in the business's currency, its country's, with its decimals; just «Closed price» until the business
// answers), «How is it sold?» (both consequences always shown, the chosen one stressed: the merchant must not
// discover it on an invoice), the VAT category (only eaten in; searched in Taxes), the order on the list
// and «On sale». «Save» waits in grey until the business has answered its money (the price is read in it;
// hub#918), and says so with «Retry» if that read fails (hub#938). A menu eaten in without a VAT category, or an amount that is not one, is refused before anything is sent. «Menu · {name}» sends only what changed. Refusals stay under their field. «Photo» (COMBO-F14,
// like an item's): a library image or a photo of its own, sent once the menu is saved (`set_image`, `upload_image`,
// «Uploading photo…»); if the menu saved and the photo did not, the dialog says so with «Retry» and the menu keeps the
// photo it had. The dialog then edits the menu it saved: «Retry» or «Save» sends what was changed since and the photo
// again, and a new menu is not made twice. When the answer to a new menu is lost, the dialog says so, and saving again
// is the same attempt, which makes no second menu.
import { Combo, type ComboOption, DecimalInput, FormModal, missingOf, moneyFieldText, MoneyInput, parseMoney, serverWhole } from '@erplora/ui/components';
import { useCommand, useLiveClient } from '@erplora/ui/sdk';
import { IonCheckbox, IonInput, IonSelect, IonSelectOption } from '@ionic/vue';
import { computed, ref, watch } from 'vue';

import BusinessMoneyError from '../../../../base/frontend/components/BusinessMoneyError.vue';
import ImageField from '../../../../base/frontend/components/ImageField.vue';
import ImageNotSaved from '../../../../base/frontend/components/ImageNotSaved.vue';
import { useAttemptedWrite } from '../../../../base/frontend/lib/attempted-write';
import { draftOf, type ImageDraft, useImageSave } from '../../../../base/frontend/lib/item-image';
import { useUnsavedFormOnOpen } from '../../../../base/frontend/lib/unsaved-changes';
import { useLocale, useT } from '../composables/useT';
import { useBusinessMoney } from '../lib/format';
import { searchTaxCategories } from '../lib/pickers';
import type { ComboCreateIn, ComboOut, ComboPatchIn } from '../../../../frontend/generated/operation-types/combo';

const props = defineProps<{
  /** The menu being edited; `null` = «New menu». */
  combo: ComboOut | null;
}>();
const open = defineModel<boolean>('open', { default: false });

interface Form {
  name: string;
  kitchenName: string;
  price: string;
  supplyKind: ComboOut['supply_kind'];
  tax: ComboOption | null;
  order: string;
  active: boolean;
}

const t = useT();
const locale = useLocale();
const client = useLiveClient();
const money = useBusinessMoney();
const searchTax = computed(() => searchTaxCategories(client, locale.value));
const creation = useAttemptedWrite('combo.combo.create', 'combo-menu', () => t('combo.form.unknown'));
const update = useCommand('combo.combo.update');
const setImage = useCommand('combo.combo.set_image');
const uploadImage = useCommand('combo.combo.upload_image');
const image = ref<ImageDraft>(draftOf(props.combo));
const photo = useImageSave<ComboOut>(
  { set: (id, chosen) => setImage.run({ id, image: chosen }), upload: (id, data) => uploadImage.run({ id, data_base64: data }) },
  image,
);
/** The menu the dialog edits: the one it opened on, or the one it saved (`null`: a new one, not made yet). */
const current = photo.record;
const pending = computed(() => creation.pending.value || update.pending.value || photo.pending.value);
const error = computed(() => (current.value ? update.error.value : creation.error.value));
const title = computed(() => (current.value ? t('combo.form.titleEdit', { name: current.value.name }) : t('combo.form.titleNew')));

function fromCombo(current: ComboOut | null): Form {
  if (!current) return { name: '', kitchenName: '', price: '', supplyKind: 'service', tax: null, order: '0', active: true };
  return {
    name: current.name,
    kitchenName: current.kitchen_name,
    price: moneyFieldText(current.price, locale.value, money.value),
    supplyKind: current.supply_kind,
    tax: current.tax_category_key ? { id: current.tax_category_key, label: current.tax_category_name ?? current.tax_category_key } : null,
    order: String(current.sort_order),
    active: current.is_active,
  };
}

const form = ref<Form>(fromCombo(null));
const tried = ref(false);

watch(
  () => [open.value, props.combo?.id] as const,
  ([isOpen]) => {
    if (!isOpen) return;
    form.value = fromCombo(props.combo);
    image.value = draftOf(props.combo);
    photo.reset(props.combo);
    tried.value = false;
    creation.start();
    update.error.value = null;
  },
  { immediate: true },
);

// The business answers (or its currency changes) with the dialog open: a closed price the person has not touched
// is rewritten from the menu with the currency's decimals («13.50» → «1350» in yen); what they typed stays as
// typed, read in the new currency when they save (the field says so when it cannot be).
watch(money, (now, before) => {
  const menu = current.value;
  if (!open.value || !menu) return;
  if (form.value.price !== moneyFieldText(menu.price, locale.value, before)) return;
  form.value = { ...form.value, price: moneyFieldText(menu.price, locale.value, now) };
});

const text = (value: unknown): string => (value === null || value === undefined ? '' : String(value));
const invalid = (message: string | undefined) => ({ 'ion-invalid': !!message, 'ion-touched': !!message });
const eatenIn = computed(() => form.value.supplyKind === 'service');
const taxMissing = computed(() => (tried.value && eatenIn.value && !form.value.tax ? t('combo.form.noTaxCategory') : undefined));

/** A whole number as the server takes it; anything else as typed, for the server to refuse. */
function whole(value: string): number {
  return (serverWhole(value) ?? 0) as number;
}

function body(price: number): ComboCreateIn {
  const f = form.value;
  return {
    name: f.name.trim(),
    kitchen_name: f.kitchenName.trim(),
    price,
    supply_kind: f.supplyKind,
    tax_category_key: eatenIn.value ? (f.tax?.id ?? null) : null,
    sort_order: whole(f.order),
    is_active: f.active,
  };
}

/** Only what changed (the old module rewrote every field and put a withdrawn menu back on sale). */
function patch(current: ComboOut, full: ComboCreateIn): ComboPatchIn {
  const out: ComboPatchIn = { id: current.id };
  if (full.name !== current.name) out.name = full.name;
  if (full.kitchen_name !== current.kitchen_name) out.kitchen_name = full.kitchen_name;
  if (full.price !== current.price) out.price = full.price;
  if (full.supply_kind !== current.supply_kind) out.supply_kind = full.supply_kind;
  if (full.supply_kind === 'service' && full.tax_category_key !== current.tax_category_key) out.tax_category_key = full.tax_category_key;
  if (full.sort_order !== current.sort_order) out.sort_order = full.sort_order;
  if (full.is_active !== current.is_active) out.is_active = full.is_active;
  return out;
}

async function save(): Promise<void> {
  tried.value = true;
  // No price is read before the business answers its money: «1500» would be read with two decimals, whatever its
  // currency counts (in yen, 150000; hub#918).
  const business = money.value;
  if (!business) return;
  const price = parseMoney(form.value.price, { money: business });
  if (!price.ok || taxMissing.value) return;
  const full = body(price.cents ?? 0);
  const record = current.value;
  let saved: ComboOut;
  try {
    if (record) saved = await update.run(patch(record, full));
    else saved = await creation.run(full);
  } catch {
    return; // The dialog paints the error; what was typed stays.
  }
  // Closed as it was (Ionic paints it while it leaves); with its photo refused it stays on the menu saved, and what is
  // typed meanwhile goes on it, compared with what it has now.
  if (await photo.save(saved)) {
    open.value = false;
    return;
  }
  form.value = fromCombo(saved);
}

// An untouched price follows the business's money when it answers after the window opened: that is no change.
const canDismiss = useUnsavedFormOnOpen(
  'combo-menu-form',
  () => {
    const stored = props.combo ? moneyFieldText(props.combo.price, locale.value, money.value) : '';
    return { ...form.value, price: form.value.price === stored ? null : form.value.price, image: image.value };
  },
  open,
);
</script>

<template>
  <FormModal
    v-model:open="open"
    :can-dismiss="canDismiss"
    testid="combo-menu-form"
    :title="title"
    :submit-label="photo.uploading.value ? $t('base.imageField.uploading') : $t('combo.save')"
    :pending="pending"
    :error="error"
    :missing="missingOf({ name: form.name })"
    :submit-disabled="!money"
    @submit="save"
  >
    <template #default="{ fieldErrors }">
      <div class="combo-menu-form">
        <BusinessMoneyError />
        <ImageNotSaved
          v-slot="{ reason }"
          :failure="photo.failure.value"
          :disabled="pending"
          testid="combo-menu-form"
          @retry="save"
        >
          {{ t('combo.form.photoNotSaved', { reason }) }}
        </ImageNotSaved>
        <ion-input
          data-testid="combo-menu-form-name"
          name="name"
          :value="form.name"
          :label="$t('combo.form.name')"
          label-placement="floating"
          fill="outline"
          mode="md"
          :maxlength="255"
          :error-text="fieldErrors.name"
          :class="invalid(fieldErrors.name)"
          @ion-input="form = { ...form, name: text($event.detail.value) }"
        />
        <ion-input
          data-testid="combo-menu-form-kitchen_name"
          name="kitchen_name"
          :value="form.kitchenName"
          :label="$t('combo.form.kitchenName')"
          :helper-text="$t('combo.form.kitchenNameHelp')"
          label-placement="floating"
          fill="outline"
          mode="md"
          :maxlength="255"
          :error-text="fieldErrors.kitchen_name"
          :class="invalid(fieldErrors.kitchen_name)"
          @ion-input="form = { ...form, kitchenName: text($event.detail.value) }"
        />
        <MoneyInput
          v-model="form.price"
          testid="combo-menu-form-price"
          name="price"
          :money="money"
          :label="money ? t('combo.form.priceIn', { currency: money.currency }) : t('combo.form.price')"
          :helper-text="t('combo.form.priceHelp')"
          :error-text="fieldErrors.price"
          :show-error="tried"
        />
        <ion-select
          data-testid="combo-menu-form-supply_kind"
          :value="form.supplyKind"
          :label="$t('combo.form.supplyLabel')"
          label-placement="floating"
          fill="outline"
          mode="md"
          interface="popover"
          @ion-change="form = { ...form, supplyKind: $event.detail.value === 'goods' ? 'goods' : 'service' }"
        >
          <ion-select-option value="service">
            {{ $t('combo.form.supplyService') }}
          </ion-select-option>
          <ion-select-option value="goods">
            {{ $t('combo.form.supplyGoods') }}
          </ion-select-option>
        </ion-select>
        <p
          class="combo-menu-form__help"
          data-testid="combo-menu-form-help-service"
          :data-active="String(eatenIn)"
        >
          {{ $t('combo.form.supplyService') }}: {{ $t('combo.form.supplyServiceHelp') }}
        </p>
        <p
          class="combo-menu-form__help"
          data-testid="combo-menu-form-help-goods"
          :data-active="String(!eatenIn)"
        >
          {{ $t('combo.form.supplyGoods') }}: {{ $t('combo.form.supplyGoodsHelp') }}
        </p>
        <Combo
          v-if="eatenIn"
          testid="combo-menu-form-tax_category"
          name="tax_category_key"
          :model-value="form.tax"
          :search="searchTax"
          :label="t('combo.form.taxCategory')"
          :placeholder="t('combo.form.taxCategoryPlaceholder')"
          :helper-text="t('combo.form.taxCategoryHelp')"
          :error-text="taxMissing || fieldErrors.tax_category_key"
          @update:model-value="form = { ...form, tax: $event }"
        />
        <DecimalInput
          whole
          testid="combo-menu-form-sort_order"
          name="sort_order"
          :model-value="form.order"
          :label="$t('combo.form.order')"
          :error-text="fieldErrors.sort_order"
          @update:model-value="form = { ...form, order: $event }"
        />
        <ion-checkbox
          data-testid="combo-menu-form-is_active"
          :checked="form.active"
          label-placement="end"
          justify="start"
          @ion-change="form = { ...form, active: $event.detail.checked }"
        >
          {{ $t('combo.form.active') }}
        </ion-checkbox>
        <ImageField
          v-model="image"
          testid="combo-menu-form-image"
          :name="form.name.trim()"
          :disabled="pending"
        />
      </div>
    </template>
  </FormModal>
</template>

<style scoped>
.combo-menu-form {
  display: grid;
  gap: 14px;
}
.combo-menu-form__help {
  margin: 0;
  font-size: 0.85rem;
  color: var(--ion-color-medium-shade, #5f5f5f);
}
.combo-menu-form__help[data-active='true'] {
  color: var(--ion-text-color, #1c1b18);
  font-weight: 500;
}
.combo-menu-form__help[data-active='false'] {
  opacity: 0.7;
}
</style>
