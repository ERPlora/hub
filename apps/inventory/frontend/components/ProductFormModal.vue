<script setup lang="ts">
// The product form (WORKBOOK «Productos», INVENTORY-F01/F02/F05/F08/F20/F26), the old table's side
// panel as a dialog (FormModal; UI-REQUESTS.md asks for DataTable's side panel). New: Name, SKU (left empty, numbered),
// Price, «Cost (<currency>)», «Initial stock», «Low stock threshold» (empty = 10), EAN-13, Description, «Allergens», «Type»,
// «Track stock for this item» (physical only; follows the hub until touched), «Unit of measure»,
// «Tax category» (required, none chosen in advance), «Categories» (when there are any; both search
// the server, TaxCategorySelect and ProductCategoriesField) and «Show on website» (INVENTORY-F36), saved in one go. While
// a name or a tax category is missing, «Save» is off and says which. «Save» also waits in grey until the business
// has answered its money (the price and the cost are read in it; hub#918), and says so with «Retry» if that read fails
// (hub#938). Editing: the SKU is locked, there is no initial stock nor type, and only what changed is sent
// (the stock is never edited here: it is received or counted). Amounts and quantities are read as
// the person typed them; a refusal stays in the dialog, each message under its field. «Photo» (INVENTORY-F30/F31, for
// who may change products): a library image or a photo of its own, sent once the product is saved (`set_image`,
// `upload_image`, «Uploading photo…»); if the product saved and the photo did not, the dialog says so with «Retry»
// (only the photo goes again) and the product keeps the photo it had. With something typed and not saved, every way out
// of the dialog — «Cancel» («Cancel editing»), its «×», Escape, a tap outside and, on the installed app, Android's Back —
// asks «Discard changes?» («Keep editing» / «Discard changes») instead of closing it (hub#1015, hub#1023:
// `useUnsavedChanges` of base, its question as the FormModal's `canDismiss`); as it opened, they close it at once.
import { AllergenSelect, type AllergenCode, FormModal, InlineFeedback, MoneyInput, moneyFieldText, parseMoney } from '@erplora/ui/components';
import { type InputOf, type OutputOf, useCommand } from '@erplora/ui/sdk';
import { useSession } from '@erplora/ui/shell';
import { IonButton, IonCheckbox, IonInput, IonNote, IonSelect, IonSelectOption, IonTextarea } from '@ionic/vue';
import { computed, ref, useTemplateRef, watch } from 'vue';

import BusinessMoneyError from '../../../../base/frontend/components/BusinessMoneyError.vue';
import ImageField from '../../../../base/frontend/components/ImageField.vue';
import { draftOf, type ImageDraft, imageStep, useImageSave } from '../../../../base/frontend/lib/item-image';
import { useUnsavedChanges } from '../../../../base/frontend/lib/unsaved-changes';
import { useT } from '../composables/useT';
import type { Unit } from '../composables/useUnits';
import { errorFields } from '../lib/errors';
import { type Money, useBusinessMoney } from '../lib/format';
import { readQuantity } from '../lib/quantity';
import { translationChanges } from '../lib/translation';
import { useTranslationLanguage } from '../composables/useTranslationLanguage';
import ProductCategoriesField from './ProductCategoriesField.vue';
import QuantityInput from './QuantityInput.vue';
import TaxCategorySelect from './TaxCategorySelect.vue';
import TranslationFields from './TranslationFields.vue';

type Product = OutputOf<'inventory.product.list'>['rows'][number];
type UnitCode = Product['unit'];

interface Fields {
  name: string;
  sku: string;
  price: string;
  cost: string;
  initialStock: string;
  threshold: string;
  ean13: string;
  description: string;
  translatedName: string;
  translatedDescription: string;
  type: Product['product_type'];
  /** The item's own decision; `null` follows the hub. */
  track: boolean | null;
  unit: UnitCode;
  tax: string;
  categories: string[];
  allergens: AllergenCode[];
  website: boolean;
}

/** The threshold a product gets when the field is left empty (WORKBOOK INVENTORY-F01). */
const DEFAULT_THRESHOLD = '10';

const props = withDefaults(
  defineProps<{
    product: Product | null;
    units: readonly Unit[];
    /** The business's «Track stock», what an item that has not decided follows. */
    hubTracksStock?: boolean;
  }>(),
  { hubTracksStock: true },
);
const open = defineModel<boolean>('open', { default: false });

const { t, locale } = useT();
const business = useBusinessMoney();
const create = useCommand('inventory.product.create');
const update = useCommand('inventory.product.update');
const setImage = useCommand('inventory.product.set_image');
const uploadImage = useCommand('inventory.product.upload_image');
const photo = useImageSave({
  set: (id, image) => setImage.run({ id, image }),
  upload: (id, data) => uploadImage.run({ id, data_base64: data }),
});
const session = useSession();
const translation = useTranslationLanguage();
const canChangePhoto = computed(() => session.can('inventory.change_product'));

const editing = computed(() => props.product !== null);

/** A decimal from the API («10.000») as the field shows it («10»). */
const quantityText = (value: string): string => value.replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '');

/** What a new product's form opens with. */
const NEW_PRODUCT: Readonly<Fields> = {
  name: '',
  sku: '',
  price: '',
  cost: '',
  initialStock: '',
  threshold: '',
  ean13: '',
  description: '',
  translatedName: '',
  translatedDescription: '',
  type: 'physical',
  track: null,
  unit: 'ud',
  tax: '',
  categories: [],
  allergens: [],
  website: true,
};

function fieldsOf(product: Product | null): Fields {
  if (!product) return { ...NEW_PRODUCT, categories: [], allergens: [] };
  return {
    name: product.name,
    sku: product.sku,
    price: moneyFieldText(product.price, locale.value, business.value),
    cost: moneyFieldText(product.cost, locale.value, business.value),
    initialStock: '',
    threshold: quantityText(product.low_stock_threshold),
    ean13: product.ean13 ?? '',
    description: product.description,
    translatedName: product.translated_name ?? '',
    translatedDescription: product.translated_description ?? '',
    type: product.product_type,
    track: product.track_stock,
    unit: product.unit,
    tax: product.tax_category_key ?? '',
    categories: [...product.category_ids],
    allergens: [...product.allergens],
    website: product.show_on_website,
  };
}

const original = ref<Fields>(fieldsOf(props.product));
const form = ref<Fields>(fieldsOf(props.product));
const image = ref<ImageDraft>(draftOf(props.product));
const tried = ref(false);

watch(
  open,
  (isOpen) => {
    if (!isOpen) return;
    original.value = fieldsOf(props.product);
    form.value = fieldsOf(props.product);
    image.value = draftOf(props.product);
    photo.reset();
    tried.value = false;
    create.error.value = null;
    update.error.value = null;
  },
  { immediate: true },
);

// The business answers (or its currency changes) with the form open: a price or cost the person has not touched is
// rewritten from the product with the currency's decimals («2.20» → «220» in yen), and so is what it opened with;
// what they typed stays as typed, read in the new currency when they save (the field says so when it cannot be).
watch(business, () => {
  if (!open.value) return;
  const now = fieldsOf(props.product);
  const untouched = (key: 'price' | 'cost') => form.value[key] === original.value[key];
  const price = untouched('price') ? now.price : form.value.price;
  const cost = untouched('cost') ? now.cost : form.value.cost;
  original.value = { ...original.value, price: now.price, cost: now.cost };
  form.value = { ...form.value, price, cost };
});

const command = computed(() => (editing.value ? update : create));
const error = computed(() => command.value.error.value);
const pending = computed(() => command.value.pending.value || photo.pending.value);
const fields = computed(() => errorFields(error.value));
const invalid = (field: string) => ({ 'ion-invalid': !!fields.value[field], 'ion-touched': !!fields.value[field] });

const title = computed(() =>
  editing.value ? t('inventory.form.editTitle', { name: props.product?.name ?? '' }) : t('inventory.form.newTitle'),
);
/** No tax category, or still the one Taxes deactivated (a «Not configured» product keeps it until changed). */
const taxMissing = computed(() => !form.value.tax || (!!props.product?.needs_tax_setup && form.value.tax === original.value.tax));
const complete = computed(() => !!business.value && !!form.value.name.trim() && !taxMissing.value);
/** What «Save» waits for, one thing at a time, or `''`; the business's money says its own. */
const needs = computed(() => {
  if (!form.value.name.trim()) return t('inventory.form.needsName');
  return taxMissing.value ? t('inventory.form.needsTax') : '';
});
const tracksNow = computed(() => form.value.track ?? (props.product ? props.product.tracks_stock : props.hubTracksStock));
const step = computed(() => props.units.find((unit) => unit.code === form.value.unit)?.increment);
/** Each unit by the name the API gives it, which already carries its code («Unit (ud)»). */
const unitOptions = computed(() =>
  props.units.length ? props.units.map((unit) => ({ code: unit.code, label: unit.name })) : [{ code: form.value.unit, label: form.value.unit }],
);

/** Something typed or chosen, the photo included, that is not saved: every way out (Cancel, ×, Escape, a tap outside,
 *  Android's Back) asks before it throws that away (hub#1015, hub#1023); as it opened, they close it. Read against what
 *  it opened with, which follows the business's currency (the watch above), so a price only rewritten in it is not a
 *  change. */
const unsaved = computed(() => {
  const now = form.value;
  const was = original.value;
  const changed = (Object.keys(now) as (keyof Fields)[]).some((key) => String(now[key]) !== String(was[key]));
  return changed || imageStep(props.product?.image ?? '', image.value).kind !== 'none';
});
const canDismiss = useUnsavedChanges(useTemplateRef<HTMLElement>('fields'), unsaved);

function set<K extends keyof Fields>(key: K, value: Fields[K]): void {
  form.value = { ...form.value, [key]: value };
}

const text = (value: unknown): string => (value === null || value === undefined ? '' : String(value));

/** The fields read as the API takes them, in the business's `money`, or `null` when an amount or a quantity cannot be read. */
function read(money: Money) {
  const price = parseMoney(form.value.price, { money });
  const cost = parseMoney(form.value.cost, { money });
  const initial = readQuantity(form.value.initialStock);
  const threshold = readQuantity(form.value.threshold);
  if (!price.ok || !cost.ok || !initial.ok || !threshold.ok) return null;
  return { price: price.cents ?? 0, cost: cost.cents ?? 0, initial: initial.value ?? '0', threshold: threshold.value ?? DEFAULT_THRESHOLD };
}

/** What an edit of `product` sends: only what changed. */
function patchOf(product: Product, values: NonNullable<ReturnType<typeof read>>): InputOf<'inventory.product.update'> {
  const now = form.value;
  const was = original.value;
  const wasRead = { price: product.price, cost: product.cost, threshold: quantityText(product.low_stock_threshold) };
  return {
    id: product.id,
    ...(now.name.trim() !== was.name ? { name: now.name.trim() } : {}),
    ...(values.price !== wasRead.price ? { price: values.price } : {}),
    ...(values.cost !== wasRead.cost ? { cost: values.cost } : {}),
    ...(values.threshold !== wasRead.threshold ? { low_stock_threshold: values.threshold } : {}),
    ...(now.ean13.trim() !== was.ean13 ? { ean13: now.ean13.trim() } : {}),
    ...(now.description !== was.description ? { description: now.description } : {}),
    ...translationChanges(now, was),
    ...(now.tax !== was.tax ? { tax_category_key: now.tax } : {}),
    ...(now.unit !== was.unit ? { unit: now.unit } : {}),
    ...(now.track !== was.track && now.track !== null ? { track_stock: now.track } : {}),
    ...(now.categories.join() !== was.categories.join() ? { category_ids: now.categories } : {}),
    ...(now.allergens.join() !== was.allergens.join() ? { allergens: now.allergens } : {}),
    ...(now.website !== was.website ? { show_on_website: now.website } : {}),
  };
}

/** The photo's step for the saved product; the dialog closes once the photo is as the form says. */
async function savePhoto(id: string): Promise<void> {
  if (await photo.save(id, props.product?.image ?? '', image.value)) open.value = false;
}

async function save(): Promise<void> {
  tried.value = true;
  // No amount is read before the business answers its money: «1500» would be read with two decimals, whatever its
  // currency counts (in yen, 150000; hub#918).
  const money = business.value;
  if (!money) return;
  const values = read(money);
  if (!values || !complete.value) return;
  const now = form.value;
  let saved: { id: string };
  try {
    if (props.product) {
      saved = await update.run(patchOf(props.product, values));
    } else {
      saved = await create.run({
        name: now.name.trim(),
        sku: now.sku.trim(),
        price: values.price,
        cost: values.cost,
        tax_category_key: now.tax,
        initial_stock: values.initial,
        low_stock_threshold: values.threshold,
        ean13: now.ean13.trim() || null,
        description: now.description,
        translated_name: now.translatedName.trim(),
        translated_description: now.translatedDescription,
        product_type: now.type,
        unit: now.unit,
        track_stock: now.type === 'service' ? null : now.track,
        category_ids: now.categories,
        allergens: now.allergens,
        show_on_website: now.website,
      });
    }
  } catch {
    return; // the dialog paints the error and stays open.
  }
  await savePhoto(saved.id);
}

function retryPhoto(): void {
  const failed = photo.failure.value;
  if (failed) void savePhoto(failed.id);
}
</script>

<template>
  <FormModal
    v-model:open="open"
    :title="title"
    testid="inventory-product-form"
    :submit-label="photo.uploading.value ? $t('base.imageField.uploading') : pending ? $t('inventory.common.saving') : editing ? $t('inventory.common.saveChanges') : $t('inventory.common.save')"
    :cancel-label="editing ? $t('inventory.form.cancelEdit') : $t('inventory.common.cancel')"
    :pending="pending"
    :error="error"
    :submit-disabled="!complete || !!photo.failure.value"
    :submit-hint="needs"
    :can-dismiss="canDismiss"
    @submit="save"
  >
    <div
      ref="fields"
      class="product-form"
    >
      <BusinessMoneyError />
      <InlineFeedback
        v-if="photo.failure.value"
        tone="warning"
        data-testid="inventory-product-photo-failed"
      >
        {{ $t('inventory.form.photoNotSaved', { reason: photo.failure.value.reason || $t('base.imageField.notSaved') }) }}
        <template #actions>
          <ion-button
            data-testid="inventory-product-photo-retry"
            fill="outline"
            size="small"
            :disabled="photo.pending.value"
            @click="retryPhoto"
          >
            {{ $t('base.imageField.retry') }}
          </ion-button>
        </template>
      </InlineFeedback>
      <ion-input
        data-testid="inventory-product-name"
        :model-value="form.name"
        :label="$t('inventory.form.name')"
        label-placement="floating"
        fill="outline"
        mode="md"
        :maxlength="200"
        :error-text="fields.name"
        :class="invalid('name')"
        @update:model-value="set('name', text($event))"
      />
      <ion-input
        data-testid="inventory-product-sku"
        :model-value="form.sku"
        :label="$t('inventory.form.sku')"
        label-placement="floating"
        fill="outline"
        mode="md"
        :maxlength="64"
        :disabled="editing"
        :helper-text="editing ? $t('inventory.form.skuIdentity') : $t('inventory.form.skuAuto')"
        :error-text="fields.sku"
        :class="invalid('sku')"
        @update:model-value="set('sku', text($event))"
      />
      <MoneyInput
        v-model="form.price"
        testid="inventory-product-price"
        :money="business"
        :label="$t('inventory.form.price')"
        :error-text="fields.price"
        :show-error="tried"
      />
      <MoneyInput
        v-model="form.cost"
        testid="inventory-product-cost"
        :money="business"
        :label="business ? $t('inventory.form.costIn', { currency: business.currency }) : $t('inventory.form.cost')"
        :error-text="fields.cost"
        :show-error="tried"
      />
      <QuantityInput
        v-if="!editing"
        v-model="form.initialStock"
        testid="inventory-product-initial-stock"
        :label="$t('inventory.form.initialStock')"
        :unit="form.unit"
        :step="step"
        :error-text="fields.initial_stock"
        :show-error="tried"
      />
      <QuantityInput
        v-model="form.threshold"
        testid="inventory-product-threshold"
        :label="$t('inventory.form.threshold')"
        :unit="form.unit"
        :step="step"
        :error-text="fields.low_stock_threshold"
        :show-error="tried"
      />
      <ion-input
        data-testid="inventory-product-ean13"
        :model-value="form.ean13"
        :label="$t('inventory.form.ean13')"
        label-placement="floating"
        fill="outline"
        mode="md"
        inputmode="numeric"
        :maxlength="13"
        :error-text="fields.ean13"
        :class="invalid('ean13')"
        @update:model-value="set('ean13', text($event))"
      />
      <ion-textarea
        data-testid="inventory-product-description"
        :model-value="form.description"
        :label="$t('inventory.form.description')"
        label-placement="floating"
        fill="outline"
        mode="md"
        :auto-grow="true"
        :maxlength="2000"
        :error-text="fields.description"
        :class="invalid('description')"
        @update:model-value="set('description', text($event))"
      />
      <TranslationFields
        testid="inventory-product-translation"
        :language="translation"
        :name="form.translatedName"
        :description="form.translatedDescription"
        :name-error="fields.translated_name"
        :description-error="fields.translated_description"
        :hint="$t('inventory.translation.hint')"
        @update:name="set('translatedName', $event)"
        @update:description="set('translatedDescription', $event)"
      />
      <AllergenSelect
        testid="inventory-product-allergens"
        :model-value="form.allergens"
        :label="$t('inventory.form.allergens')"
        :helper-text="$t('inventory.form.allergensHint')"
        :error-text="fields.allergens"
        :disabled="pending"
        @update:model-value="set('allergens', $event)"
      />
      <ion-select
        v-if="!editing"
        data-testid="inventory-product-type"
        :model-value="form.type"
        :label="$t('inventory.form.type')"
        label-placement="floating"
        fill="outline"
        mode="md"
        interface="popover"
        @update:model-value="set('type', $event === 'service' ? 'service' : 'physical')"
      >
        <ion-select-option value="physical">
          {{ $t('inventory.form.physical') }}
        </ion-select-option>
        <ion-select-option value="service">
          {{ $t('inventory.form.service') }}
        </ion-select-option>
      </ion-select>
      <div
        v-if="form.type !== 'service'"
        class="product-form__check"
      >
        <ion-checkbox
          data-testid="inventory-product-track-stock"
          label-placement="end"
          justify="start"
          :model-value="tracksNow"
          @update:model-value="set('track', !!$event)"
        >
          <span>{{ $t('inventory.form.trackStock') }}</span>
        </ion-checkbox>
        <ion-note
          v-if="form.track !== true"
          data-testid="inventory-product-track-note"
        >
          {{ form.track === null ? $t('inventory.form.trackInherit') : $t('inventory.form.trackOff') }}
        </ion-note>
      </div>
      <ion-select
        data-testid="inventory-product-unit"
        :model-value="form.unit"
        :label="$t('inventory.form.unit')"
        label-placement="floating"
        fill="outline"
        mode="md"
        interface="popover"
        :error-text="fields.unit"
        :class="invalid('unit')"
        @update:model-value="set('unit', (text($event) || 'ud') as UnitCode)"
      >
        <ion-select-option
          v-for="option in unitOptions"
          :key="option.code"
          :value="option.code"
        >
          {{ option.label }}
        </ion-select-option>
      </ion-select>
      <TaxCategorySelect
        testid="inventory-product-tax"
        :model-value="form.tax"
        :mark-missing="editing"
        :error-text="fields.tax_category_key"
        @update:model-value="set('tax', $event)"
      />
      <ProductCategoriesField
        testid="inventory-product-categories"
        :model-value="form.categories"
        :error-text="fields.category_ids"
        @update:model-value="set('categories', $event)"
      />
      <div class="product-form__check">
        <ion-checkbox
          data-testid="inventory-product-show-on-website"
          label-placement="end"
          justify="start"
          :model-value="form.website"
          @update:model-value="set('website', !!$event)"
        >
          <span>{{ $t('inventory.form.showOnWebsite') }}</span>
        </ion-checkbox>
        <ion-note
          v-if="!form.website"
          data-testid="inventory-product-show-on-website-note"
        >
          {{ $t('inventory.form.showOnWebsiteOff') }}
        </ion-note>
      </div>
      <ImageField
        v-if="canChangePhoto"
        v-model="image"
        testid="inventory-product-image"
        :name="form.name.trim()"
        :disabled="pending"
      />
    </div>
  </FormModal>
</template>

<style scoped>
.product-form {
  display: grid;
  gap: 16px;
}

.product-form__check {
  display: grid;
  gap: 4px;
}

.product-form__check ion-note {
  font-size: 0.8rem;
}
</style>
