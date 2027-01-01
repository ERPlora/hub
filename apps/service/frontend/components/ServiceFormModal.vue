<script setup lang="ts">
// SERVICE-F01, F02, F03: the old table's side panel as a dialog. «New service» asks for Name, Pricing
// (Fixed price by default), «Price (PLN)» (in the business's currency, its country's, with its decimals; just
// «Price» until the business answers; service-business-currency), Duration (min; empty = the settings'), Buffer after (min; the
// time kept free after each appointment; empty = the settings'), Category (searched; empty =
// «No category») and Tax category (searched in Taxes; the settings' default comes chosen; no empty
// option). «Create service» needs a name and a tax category, and waits in grey until the business has answered its
// money (the price is read in it; hub#918), saying so with «Retry» if that read fails (hub#938); with no tax category in Taxes at all it says where to make them. A row opens «Editing service — {name}»: «Save changes» sends only what
// changed (no category = `category_id: null`), and below the form who performs the service: it sends first the rows typed
// and whoever is chosen and not assigned yet, and counts them as unsaved changes (hub#4539, hub#4694). «Photo» (SERVICE-F34/F35,
// for who may edit services): a library image (Hair and Beauty first) or a photo of its own, sent once the service is
// saved (`set_image`, `upload_image`, «Uploading photo…»); if the service saved and the photo did not, the form says so
// with «Retry» and the service keeps the photo it had. The form then edits the service it saved: «Retry» or «Save
// changes» sends what was changed since and the photo again, and a new service is not made twice. A new service whose answer is lost on
// its way says it could not be confirmed, and «Create service» again is the same attempt, which the server answers with
// the service it had created. The business's own fields go after the photo, saved with the service.
import { Combo, type ComboOption, DecimalInput, FormModal, InlineFeedback, missingOf, moneyFieldText, MoneyInput, parseMoney, serverWhole } from '@erplora/ui/components';
import { ApiError, useCommand, useLive, useLiveClient } from '@erplora/ui/sdk';
import { IonInput, IonSelect, IonSelectOption } from '@ionic/vue';
import { computed, ref, useTemplateRef, watch } from 'vue';

import { useAttemptedWrite } from '../../../../base/frontend/lib/attempted-write';
import { useUnsavedForm } from '../../../../base/frontend/lib/unsaved-changes';

import { useCustomFieldsForm } from '../../../../base/frontend/lib/custom-fields-form';
import BusinessMoneyError from '../../../../base/frontend/components/BusinessMoneyError.vue';
import CustomFieldsForm from '../../../../base/frontend/components/CustomFieldsForm.vue';
import ImageField from '../../../../base/frontend/components/ImageField.vue';
import ImageNotSaved from '../../../../base/frontend/components/ImageNotSaved.vue';
import { draftOf, type ImageDraft, useImageSave } from '../../../../base/frontend/lib/item-image';
import type { CustomFieldValueOut } from '../../../../base/frontend/operations/custom_fields';
import { useLocale, useT } from '../composables/useT';
import { useBusinessMoney } from '../lib/format';
import { searchServiceCategories, searchTaxCategories } from '../lib/pickers';
import type { ServiceDetailOut, ServiceOut, ServicePatchIn } from '../../../../frontend/generated/operation-types/service';
import ServiceProfessionals from './ServiceProfessionals.vue';

const PRICING: readonly ServiceOut['pricing_type'][] = ['fixed', 'hourly', 'from', 'variable', 'free'];
/** The library's sectors a service's photo is looked for in first. */
const PHOTO_FOLDERS = ['beauty_hair', 'beauty_body'] as const;

const props = withDefaults(
  defineProps<{
    /** The service being edited; `null` = «New service». */
    service: ServiceOut | null;
    /** May edit services: the professionals section changes them. */
    canChange?: boolean;
    /** The business's own fields, with what the service keeps in them. */
    customFields?: readonly CustomFieldValueOut[];
  }>(),
  { canChange: false, customFields: () => [] },
);

const open = defineModel<boolean>('open', { default: false });

const professionals = useTemplateRef<InstanceType<typeof ServiceProfessionals>>('professionals');
const canDismiss = useUnsavedForm(
  'service-form',
  () => ({
    form: open.value ? form.value : original.value,
    image: image.value,
    rows: open.value && !!professionals.value?.unsaved,
    own: open.value && own.changed.value && own.values.value,
  }),
  () => ({ form: original.value, image: draftOf(props.service), rows: false, own: false }),
);

interface Form {
  name: string;
  pricing: ServiceOut['pricing_type'];
  price: string;
  duration: string;
  buffer: string;
  category: ComboOption | null;
  tax: ComboOption | null;
}

const t = useT();
const locale = useLocale();
const client = useLiveClient();
const money = useBusinessMoney();
const searchCategories = searchServiceCategories(client);
const searchTaxes = computed(() => searchTaxCategories(client, t, locale.value));

const { data: settings } = useLive('service.settings.get', {});
// Whether Taxes has any category at all (one is enough to know).
const { data: taxes } = useLive('tax.category.list', { limit: 1 });
const noTaxes = computed(() => taxes.value !== undefined && taxes.value.total === 0);

const creation = useAttemptedWrite('service.service.create', 'service');
const update = useCommand('service.service.update');
const setImage = useCommand('service.service.set_image');
const uploadImage = useCommand('service.service.upload_image');
const image = ref<ImageDraft>(draftOf(props.service));
const photo = useImageSave<ServiceOut | ServiceDetailOut>(
  { set: (id, chosen) => setImage.run({ id, image: chosen }), upload: (id, data) => uploadImage.run({ id, data_base64: data }) },
  image,
);
/** The service the form edits: the one it opened on, or the one it saved (`null`: a new one, not made yet). */
const current = photo.record;
/** The business's own fields: those of the service it saved, once it did. */
const customFields = computed(() => (current.value && 'custom_fields' in current.value ? current.value.custom_fields : props.customFields));
const own = useCustomFieldsForm(() => customFields.value);
const ownFields = useTemplateRef<InstanceType<typeof CustomFieldsForm>>('ownFields');
const pending = computed(() => creation.pending.value || update.pending.value || photo.pending.value || !!professionals.value?.saving);
const createError = computed(() =>
  creation.lost.value ? new ApiError(0, 'answer_lost', t('service.services.form.unknown')) : creation.error.value,
);
const error = computed(() => (current.value ? update.error.value : createError.value));
const title = computed(() =>
  current.value ? t('service.services.form.titleEdit', { name: current.value.name }) : t('service.services.form.titleNew'),
);

const form = ref<Form>(blank());
const taxTouched = ref(false);
const tried = ref(false);

function defaultTax(): ComboOption | null {
  const now = settings.value;
  return now?.default_tax_category_key ? { id: now.default_tax_category_key, label: now.default_tax_category_name ?? now.default_tax_category_key } : null;
}

function blank(): Form {
  return { name: '', pricing: 'fixed', price: '', duration: '', buffer: '', category: null, tax: null };
}

function fromService(service: ServiceOut): Form {
  return {
    name: service.name,
    pricing: service.pricing_type,
    price: moneyFieldText(service.price, locale.value, money.value),
    duration: String(service.duration_minutes),
    buffer: String(service.buffer_after),
    category: service.category_id ? { id: service.category_id, label: service.category_name ?? '' } : null,
    tax: service.tax_category_key ? { id: service.tax_category_key, label: service.tax_category_name ?? service.tax_category_key } : null,
  };
}

const original = computed<Form>(() => (current.value ? fromService(current.value) : { ...blank(), tax: defaultTax() }));

watch(
  () => [open.value, props.service?.id] as const,
  ([isOpen]) => {
    if (!isOpen) return;
    form.value = props.service ? fromService(props.service) : { ...blank(), tax: defaultTax() };
    image.value = draftOf(props.service);
    photo.reset(props.service);
    own.reset();
    taxTouched.value = false;
    tried.value = false;
    creation.start();
    update.error.value = null;
  },
  { immediate: true },
);

// The business answers (or its currency changes) with the dialog open: a price the person has not touched is
// rewritten from the service with the currency's decimals («15.00» → «1500» in yen); what they typed stays as
// typed, read in the new currency when they save (the field says so when it cannot be).
watch(money, (now, before) => {
  const service = current.value;
  if (!open.value || !service) return;
  if (form.value.price !== moneyFieldText(service.price, locale.value, before)) return;
  form.value = { ...form.value, price: moneyFieldText(service.price, locale.value, now) };
});

// The settings may arrive after the dialog opened: a new service takes their tax category until one is picked.
watch(settings, () => {
  if (!current.value && !taxTouched.value) form.value = { ...form.value, tax: defaultTax() };
});

const text = (value: unknown): string => (value === null || value === undefined ? '' : String(value));
const invalid = (message: string | undefined) => ({ 'ion-invalid': !!message, 'ion-touched': !!message });
/** Whole minutes as the server takes them; anything else as typed, for the server to refuse. */
const whole = (value: string): number => (serverWhole(value) ?? value.trim()) as number;

function pickTax(option: ComboOption | null): void {
  taxTouched.value = true;
  form.value = { ...form.value, tax: option };
}

function patch(service: ServiceOut, price: number): ServicePatchIn {
  const f = form.value;
  const out: ServicePatchIn = { id: service.id };
  if (f.name.trim() !== service.name) out.name = f.name.trim();
  if (f.pricing !== service.pricing_type) out.pricing_type = f.pricing;
  if (price !== service.price) out.price = price;
  if (f.duration.trim() !== String(service.duration_minutes)) out.duration_minutes = whole(f.duration);
  if (f.buffer.trim() !== String(service.buffer_after)) out.buffer_after = whole(f.buffer);
  if ((f.category?.id ?? null) !== service.category_id) out.category_id = f.category?.id ?? null;
  if (f.tax && f.tax.id !== service.tax_category_key) out.tax_category_key = f.tax.id;
  return out;
}

/** The service as the server answers what the window sends: the changes of `record`, or a new one. */
function send(record: ServiceOut | null, price: number, tax: string): Promise<ServiceOut> {
  if (record) return update.run({ ...patch(record, price), ...own.sent() });
  const f = form.value;
  return creation.run({
    name: f.name.trim(),
    pricing_type: f.pricing,
    price,
    ...(f.duration.trim() ? { duration_minutes: whole(f.duration) } : {}),
    ...(f.buffer.trim() ? { buffer_after: whole(f.buffer) } : {}),
    category_id: f.category?.id ?? null,
    tax_category_key: tax,
    ...own.sent(),
  });
}

async function save(): Promise<void> {
  tried.value = true;
  // No price is read before the business answers its money: «1500» would be read with two decimals, whatever its
  // currency counts (in yen, 150000; hub#918).
  const business = money.value;
  if (!business) return;
  const f = form.value;
  const read = parseMoney(f.price, { money: business });
  if (!(ownFields.value?.readable() ?? true) || !read.ok || !f.tax) return;
  const price = read.cents ?? 0;
  // A row or a person that cannot be sent keeps the window open, the reason in its section and the service not sent yet.
  if (professionals.value && !(await professionals.value.saveTyped(business))) return;
  let saved: ServiceOut;
  try {
    saved = await send(current.value, price, f.tax.id);
  } catch {
    professionals.value?.forgetAssigned();
    return; // The dialog paints the error; what was typed stays.
  }
  // Closed as it was (Ionic paints it while it leaves); with its photo refused it stays on the service saved, and what is
  // typed meanwhile goes on it, compared with what it has now.
  if (await photo.save(saved)) {
    open.value = false;
    return;
  }
  professionals.value?.forgetAssigned();
  own.reset();
  form.value = fromService(saved);
}
</script>

<template>
  <FormModal
    v-model:open="open"
    :can-dismiss="canDismiss"
    testid="service-form"
    :copy-link="!!service"
    :phone-layout="service ? 'fullscreen' : 'sheet'"
    :title="title"
    :submit-label="photo.uploading.value ? $t('base.imageField.uploading') : current ? $t('service.services.form.save') : $t('service.services.form.create')"
    :pending="pending"
    :error="error"
    :missing="missingOf({ name: form.name, tax_category_key: form.tax })"
    :submit-disabled="!money || (!current && noTaxes)"
    @submit="save"
  >
    <template #default="{ fieldErrors }">
      <div
        class="service-form"
      >
        <BusinessMoneyError />
        <ImageNotSaved
          v-slot="{ reason }"
          :failure="photo.failure.value"
          :disabled="pending"
          testid="service-form"
          @retry="save"
        >
          {{ t('service.services.form.photoNotSaved', { reason }) }}
        </ImageNotSaved>
        <ion-input
          data-testid="service-form-name"
          name="name"
          :value="form.name"
          :label="$t('service.services.form.name')"
          label-placement="floating"
          fill="outline"
          mode="md"
          :maxlength="200"
          :error-text="fieldErrors.name"
          :class="invalid(fieldErrors.name)"
          @ion-input="form = { ...form, name: text($event.detail.value) }"
        />
        <ion-select
          data-testid="service-form-pricing_type"
          name="pricing_type"
          :value="form.pricing"
          :label="$t('service.services.form.pricingType')"
          label-placement="floating"
          fill="outline"
          mode="md"
          interface="popover"
          :error-text="fieldErrors.pricing_type"
          @ion-change="form = { ...form, pricing: $event.detail.value as ServiceOut['pricing_type'] }"
        >
          <ion-select-option
            v-for="type in PRICING"
            :key="type"
            :value="type"
          >
            {{ t(`service.pricing.${type}`) }}
          </ion-select-option>
        </ion-select>
        <MoneyInput
          testid="service-form-price"
          name="price"
          :model-value="form.price"
          :money="money"
          :label="money ? t('service.services.form.priceIn', { currency: money.currency }) : t('service.services.form.price')"
          :error-text="fieldErrors.price"
          :show-error="tried"
          @update:model-value="form = { ...form, price: $event }"
        />
        <DecimalInput
          whole
          testid="service-form-duration"
          name="duration_minutes"
          :model-value="form.duration"
          :label="$t('service.services.form.duration')"
          :error-text="fieldErrors.duration_minutes"
          @update:model-value="form = { ...form, duration: $event }"
        />
        <DecimalInput
          whole
          testid="service-form-buffer"
          name="buffer_after"
          :model-value="form.buffer"
          :label="$t('service.services.form.bufferAfter')"
          :helper-text="$t('service.services.form.bufferAfterHelp')"
          :error-text="fieldErrors.buffer_after"
          @update:model-value="form = { ...form, buffer: $event }"
        />
        <Combo
          testid="service-form-category"
          name="category_id"
          :model-value="form.category"
          :search="searchCategories"
          :label="t('service.services.form.category')"
          :placeholder="t('service.services.form.noCategory')"
          :error-text="fieldErrors.category_id || fieldErrors.category"
          @update:model-value="form = { ...form, category: $event }"
        />
        <Combo
          testid="service-form-tax"
          name="tax_category_key"
          :model-value="form.tax"
          :search="searchTaxes"
          :clearable="false"
          :label="t('service.services.form.tax')"
          :error-text="fieldErrors.tax_category_key"
          @update:model-value="pickTax"
        />
        <InlineFeedback
          v-if="!current && noTaxes"
          tone="warning"
          data-testid="service-form-tax-missing"
        >
          {{ t('service.services.form.taxMissing') }}
        </InlineFeedback>
        <ImageField
          v-if="canChange"
          v-model="image"
          testid="service-form-image"
          :name="form.name.trim()"
          :folders="PHOTO_FOLDERS"
          :disabled="pending"
        />
        <CustomFieldsForm
          ref="ownFields"
          v-model="own.values.value"
          :fields="customFields"
          :errors="fieldErrors"
          testid="service-form"
        />
        <ServiceProfessionals
          v-if="service"
          ref="professionals"
          :service-id="service.id"
          :can-change="canChange"
        />
      </div>
    </template>
  </FormModal>
</template>

<style scoped>
.service-form {
  display: grid;
  gap: 14px;
}
</style>
