<script setup lang="ts">
// The product form (WORKBOOK «Productos», INVENTORY-F01/F02/F05/F08/F20/F26), the old table's side
// panel as a dialog (FormModal; UI-REQUESTS.md asks for DataTable's side panel). New: Name, SKU (left empty, numbered),
// Price, «Cost (<currency>)», «Initial stock», «Low stock threshold» (empty = 10), EAN-13, Description, «Allergens», «Type»,
// «Track stock for this item» (physical only; follows the hub until touched), «Unit of measure» (with, for a
// unit of weight, «Approximate weight per box (kg)»),
// «Tax category» (required, none chosen in advance), «Categories» (when there are any; both search
// the server, TaxCategorySelect and ProductCategoriesField), «Show on website» (INVENTORY-F36) and the business's own fields, saved in one go. «Save»
// marks a name or a tax category still missing. It waits in grey until the business
// has answered its money (the price and the cost are read in it; hub#918), and says so with «Retry» if that read fails
// (hub#938). Editing: the SKU is locked, there is no initial stock nor type, and only what changed is sent
// (the stock is never edited here: it is received or counted). Amounts and quantities are read as
// the person typed them; a refusal stays in the dialog, each message under its field until that field is corrected.
// «Photo» (INVENTORY-F30/F31, for who may change products): a library image or a photo of its own, sent once the
// product is saved (`set_image`, `upload_image`, «Uploading photo…»); if the product saved and the photo did not, the
// dialog says so with «Retry» and the product keeps the photo it had. The dialog then edits the product it saved: «Retry»
// or «Save changes» sends what was changed since and the photo again, and a new product is not made twice. With something typed and not saved, every way out
// of the dialog — «Cancel» («Cancel editing»), its «×», Escape, a tap outside and, on the installed app, Android's Back —
// asks «Discard changes?» («Keep editing» / «Discard changes») instead of closing it (hub#1015, hub#1023:
// `useUnsavedChanges` of base, its question as the FormModal's `canDismiss`); as it opened, they close it at once.
// A new product whose answer is lost on its way says that it could not be confirmed, and «Save» again is the same attempt,
// which the server answers with the product it had created.
import { AllergenSelect, FormModal, missingOf, MoneyInput, parseMoney } from '@erplora/ui/components';
import { useCommand } from '@erplora/ui/sdk';
import { useSession } from '@erplora/ui/shell';
import { IonCheckbox, IonInput, IonNote, IonSelect, IonSelectOption, IonTextarea } from '@ionic/vue';
import { computed, ref, useTemplateRef, watch } from 'vue';

import BusinessMoneyError from '../../../../base/frontend/components/BusinessMoneyError.vue';
import CustomFieldsForm from '../../../../base/frontend/components/CustomFieldsForm.vue';
import ImageField from '../../../../base/frontend/components/ImageField.vue';
import ImageNotSaved from '../../../../base/frontend/components/ImageNotSaved.vue';
import { useAttemptedWrite } from '../../../../base/frontend/lib/attempted-write';
import { useCustomFieldsForm } from '../../../../base/frontend/lib/custom-fields-form';
import { draftOf, type ImageDraft, imageStep, useImageSave } from '../../../../base/frontend/lib/item-image';
import { useUnsavedChanges } from '../../../../base/frontend/lib/unsaved-changes';
import type { CustomFieldValueOut } from '../../../../base/frontend/operations/custom_fields';
import { useT } from '../composables/useT';
import type { Unit } from '../composables/useUnits';
import { type Money, useBusinessMoney } from '../lib/format';
import { type Fields, fieldsOf, type Figures, patchOf } from '../lib/product-fields';
import { readQuantity } from '../lib/quantity';
import ProductCategoriesField from './ProductCategoriesField.vue';
import ProductUnitFields from './ProductUnitFields.vue';
import QuantityInput from './QuantityInput.vue';
import TaxCategorySelect from './TaxCategorySelect.vue';
import type { ProductDetailOut, ProductListRow, ProductOut } from '../../../../frontend/generated/operation-types/inventory';

type Product = ProductOut & Partial<Pick<ProductListRow, 'field_values'> & Pick<ProductDetailOut, 'custom_fields'>>;

/** The threshold a product gets when the field is left empty (WORKBOOK INVENTORY-F01). */
const DEFAULT_THRESHOLD = '10';

const props = withDefaults(
  defineProps<{
    product: Product | null;
    units: readonly Unit[];
    /** The business's «Track stock», what an item that has not decided follows. */
    hubTracksStock?: boolean;
    /** The business's own fields, with what the product keeps in them. */
    customFields?: readonly CustomFieldValueOut[];
  }>(),
  { hubTracksStock: true, customFields: () => [] },
);
const open = defineModel<boolean>('open', { default: false });

const { t, locale } = useT();
const business = useBusinessMoney();
const create = useAttemptedWrite('inventory.product.create', 'product', () => t('inventory.form.unknown'));
const update = useCommand('inventory.product.update');
const setImage = useCommand('inventory.product.set_image');
const uploadImage = useCommand('inventory.product.upload_image');
const image = ref<ImageDraft>(draftOf(props.product));
const photo = useImageSave<Product>(
  { set: (id, chosen) => setImage.run({ id, image: chosen }), upload: (id, data) => uploadImage.run({ id, data_base64: data }) },
  image,
);
/** The product the dialog edits: the one it opened on, or the one it saved (`null`: a new one, not made yet). */
const current = photo.record;
const session = useSession();
const canChangePhoto = computed(() => session.can('inventory.change_product'));

/** The business's own fields: those of the product it saved, once it did. */
const customFields = computed(() => current.value?.custom_fields ?? props.customFields);
const own = useCustomFieldsForm(() => customFields.value);
const ownFields = useTemplateRef<InstanceType<typeof CustomFieldsForm>>('ownFields');

const editing = computed(() => current.value !== null);

const typed = (product: Product | null): Fields => fieldsOf(product, locale.value, business.value);
const original = ref<Fields>(typed(props.product));
const form = ref<Fields>(typed(props.product));
const tried = ref(false);

watch(
  open,
  (isOpen) => {
    if (!isOpen) return;
    original.value = typed(props.product);
    form.value = typed(props.product);
    image.value = draftOf(props.product);
    photo.reset(props.product);
    own.reset();
    tried.value = false;
    create.start();
    update.error.value = null;
  },
  { immediate: true },
);

// The business answers (or its currency changes) with the form open: a price or cost the person has not touched is
// rewritten from the product with the currency's decimals («2.20» → «220» in yen), and so is what it opened with;
// what they typed stays as typed, read in the new currency when they save (the field says so when it cannot be).
watch(business, () => {
  if (!open.value) return;
  const now = typed(current.value);
  const untouched = (key: 'price' | 'cost') => form.value[key] === original.value[key];
  const price = untouched('price') ? now.price : form.value.price;
  const cost = untouched('cost') ? now.cost : form.value.cost;
  original.value = { ...original.value, price: now.price, cost: now.cost };
  form.value = { ...form.value, price, cost };
});

const command = computed(() => (editing.value ? update : create));
const error = computed(() => command.value.error.value);
const pending = computed(() => command.value.pending.value || photo.pending.value);
const invalid = (reason: string | undefined) => ({ 'ion-invalid': !!reason, 'ion-touched': !!reason });

const title = computed(() =>
  current.value ? t('inventory.form.editTitle', { name: current.value.name }) : t('inventory.form.newTitle'),
);
/** No tax category, or still the one Taxes deactivated (a «Not configured» product keeps it until changed). */
const taxMissing = computed(() => !form.value.tax || (!!current.value?.needs_tax_setup && form.value.tax === original.value.tax));
const tracksNow = computed(() => form.value.track ?? (current.value ? current.value.tracks_stock : props.hubTracksStock));
const step = computed(() => props.units.find((unit) => unit.code === form.value.unit)?.increment);

/** Something typed or chosen, the photo included, that is not saved: every way out (Cancel, ×, Escape, a tap outside,
 *  Android's Back) asks before it throws that away (hub#1015, hub#1023); as it opened, they close it. Read against what
 *  it opened with, which follows the business's currency (the watch above), so a price only rewritten in it is not a
 *  change. */
const unsaved = computed(() => {
  const now = form.value;
  const was = original.value;
  const changed = (Object.keys(now) as (keyof Fields)[]).some((key) => String(now[key]) !== String(was[key]));
  return changed || own.changed.value || imageStep(props.product?.image ?? '', image.value).kind !== 'none';
});
const canDismiss = useUnsavedChanges(useTemplateRef<HTMLElement>('fields'), unsaved);

function set<K extends keyof Fields>(key: K, value: Fields[K]): void {
  form.value = { ...form.value, [key]: value };
}

const text = (value: unknown): string => (value === null || value === undefined ? '' : String(value));

/** The fields read as the API takes them, in the business's `money`, or `null` when an amount or a quantity cannot be read. */
function read(money: Money): Figures | null {
  const price = parseMoney(form.value.price, { money });
  const cost = parseMoney(form.value.cost, { money });
  const initial = readQuantity(form.value.initialStock, locale.value);
  const threshold = readQuantity(form.value.threshold, locale.value);
  const box = readQuantity(form.value.boxWeight, locale.value, { positive: true });
  if (!price.ok || !cost.ok || !initial.ok || !threshold.ok || !box.ok) return null;
  return { price: price.cents ?? 0, cost: cost.cents ?? 0, initial: initial.value ?? '0', threshold: threshold.value ?? DEFAULT_THRESHOLD, box: box.value ?? null };
}

async function save(): Promise<void> {
  tried.value = true;
  // No amount is read before the business answers its money: «1500» would be read with two decimals, whatever its
  // currency counts (in yen, 150000; hub#918).
  const money = business.value;
  if (!money) return;
  const values = read(money);
  if (!(ownFields.value?.readable() ?? true) || !values) return;
  const now = form.value;
  const record = current.value;
  let saved: Product;
  try {
    if (record) {
      saved = await update.run({ ...patchOf(record, { was: original.value, now }, values), ...own.sent() });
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
        product_type: now.type,
        unit: now.unit,
        box_weight: values.box,
        track_stock: now.type === 'service' ? null : now.track,
        category_ids: now.categories,
        allergens: now.allergens,
        show_on_website: now.website,
        ...own.sent(),
      });
    }
  } catch {
    return; // the dialog paints the error and stays open.
  }
  // Closed as it was (Ionic paints it while it leaves); with its photo refused it stays on the product saved, and what is
  // typed meanwhile goes on it, compared with what it has now.
  if (await photo.save(saved)) {
    open.value = false;
    return;
  }
  own.reset();
  original.value = typed(saved);
  form.value = typed(saved);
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
    :missing="missingOf({ name: form.name, tax_category_key: !taxMissing })"
    :submit-disabled="!business"
    :can-dismiss="canDismiss"
    @submit="save"
  >
    <template #default="{ fieldErrors }">
      <div
        ref="fields"
        class="product-form"
      >
        <BusinessMoneyError />
        <ImageNotSaved
          v-slot="{ reason }"
          :failure="photo.failure.value"
          :disabled="pending"
          testid="inventory-product"
          @retry="save"
        >
          {{ $t('inventory.form.photoNotSaved', { reason }) }}
        </ImageNotSaved>
        <ion-input
          data-testid="inventory-product-name"
          :model-value="form.name"
          :label="$t('inventory.form.name')"
          label-placement="floating"
          fill="outline"
          mode="md"
          :maxlength="200"
          name="name"
          :error-text="fieldErrors.name"
          :class="invalid(fieldErrors.name)"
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
          name="sku"
          :error-text="fieldErrors.sku"
          :class="invalid(fieldErrors.sku)"
          @update:model-value="set('sku', text($event))"
        />
        <MoneyInput
          v-model="form.price"
          testid="inventory-product-price"
          :money="business"
          :label="$t('inventory.form.price')"
          name="price"
          :error-text="fieldErrors.price"
          :show-error="tried"
        />
        <MoneyInput
          v-model="form.cost"
          testid="inventory-product-cost"
          :money="business"
          :label="business ? $t('inventory.form.costIn', { currency: business.currency }) : $t('inventory.form.cost')"
          name="cost"
          :error-text="fieldErrors.cost"
          :show-error="tried"
        />
        <QuantityInput
          v-if="!editing"
          v-model="form.initialStock"
          testid="inventory-product-initial-stock"
          :label="$t('inventory.form.initialStock')"
          :unit="form.unit"
          :step="step"
          name="initial_stock"
          :error-text="fieldErrors.initial_stock"
          :show-error="tried"
        />
        <QuantityInput
          v-model="form.threshold"
          testid="inventory-product-threshold"
          :label="$t('inventory.form.threshold')"
          :unit="form.unit"
          :step="step"
          name="low_stock_threshold"
          :error-text="fieldErrors.low_stock_threshold"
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
          name="ean13"
          :error-text="fieldErrors.ean13"
          :class="invalid(fieldErrors.ean13)"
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
          name="description"
          :error-text="fieldErrors.description"
          :class="invalid(fieldErrors.description)"
          @update:model-value="set('description', text($event))"
        />
        <AllergenSelect
          testid="inventory-product-allergens"
          :model-value="form.allergens"
          :label="$t('inventory.form.allergens')"
          :helper-text="$t('inventory.form.allergensHint')"
          name="allergens"
          :error-text="fieldErrors.allergens"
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
        <ProductUnitFields
          v-model:unit="form.unit"
          v-model:box-weight="form.boxWeight"
          :units="units"
          :field-errors="fieldErrors"
          :show-error="tried"
        />
        <TaxCategorySelect
          testid="inventory-product-tax"
          :model-value="form.tax"
          :mark-missing="editing"
          name="tax_category_key"
          :error-text="fieldErrors.tax_category_key"
          @update:model-value="set('tax', $event)"
        />
        <ProductCategoriesField
          testid="inventory-product-categories"
          :model-value="form.categories"
          name="category_ids"
          :error-text="fieldErrors.category_ids"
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
        <CustomFieldsForm
          ref="ownFields"
          v-model="own.values.value"
          :fields="customFields"
          :errors="fieldErrors"
          testid="inventory-product"
        />
      </div>
    </template>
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
