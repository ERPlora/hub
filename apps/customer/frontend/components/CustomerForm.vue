<script setup lang="ts">
// The card's form (CUSTOMER-F01, F04, F11), one for «Add» and «Edit» (WORKBOOK «Un solo formulario
// de ficha»): name, phone, email, tax id and company in sight; the rest behind «More details» (a
// native <details>, closed, as in the product) when adding; in «Edit» everything at once, then the
// business's custom fields (base's `CustomFieldsForm`) and «Active». The parent owns the model
// (`v-model`, `v-model:field-values`) and the submit; the server validates and its 422 comes back in
// `errors`, painted under its field («More details» opens when the field is in there). A custom number that cannot be
// read is told by `readable()`, and the parent does not save. The birthday and the anniversary are typed as a day and a
// month, the year only if known (AnnualDateField).
// The country is the shared Combo (the product's `ok-combo`): typing its name, or its code, filters
// the ~250 countries; the card keeps the ISO code, and clearing the field leaves it without one.
import { Combo, type ComboOption } from '@erplora/ui/components';
import { IonCheckbox, IonInput, IonSelect, IonSelectOption, IonTextarea } from '@ionic/vue';
import { computed, ref, useTemplateRef, watch } from 'vue';

import AnnualDateField from './AnnualDateField.vue';
import { countryName, countryOptions } from '../lib/countries';
import {
  CHANNELS,
  type CustomerField,
  type CustomerFields,
  ESSENTIAL_FIELDS,
  MORE_FIELDS,
  PICKABLE_SOURCES,
  STAGES,
} from '../lib/customerForm';
import { useCustomerI18n } from '../lib/useCustomerI18n';
import CustomFieldsForm from '../../../../base/frontend/components/CustomFieldsForm.vue';
import type { CustomFieldValueOut } from '../../../../base/frontend/operations/custom_fields';

const form = defineModel<CustomerFields>({ required: true });
const fieldValues = defineModel<Record<string, string>>('fieldValues', { default: () => ({}) });
const props = withDefaults(
  defineProps<{
    mode: 'create' | 'edit';
    /** Per-field messages of the last refusal (`phone`, `field_values.<id>`…). */
    errors?: Record<string, string>;
    /** The business's active custom fields (edit only). */
    customFields?: CustomFieldValueOut[];
  }>(),
  { errors: () => ({}), customFields: () => [] },
);

const { t, locale } = useCustomerI18n();

const LABELS: Record<Exclude<CustomerField, 'is_active'>, string> = {
  name: 'customer.form.name',
  phone: 'customer.form.phone',
  email: 'customer.form.email',
  tax_id: 'customer.form.taxId',
  company_name: 'customer.form.company',
  address: 'customer.form.address',
  city: 'customer.form.city',
  postal_code: 'customer.form.postalCode',
  country: 'customer.form.country',
  birthday: 'customer.form.birthday',
  anniversary: 'customer.form.anniversary',
  source: 'customer.form.source',
  lifecycle_stage: 'customer.form.stage',
  preferred_channel: 'customer.form.preferredChannel',
  notes: 'customer.form.notes',
};

/** The longest each text takes (schemas.py). */
const MAX_LENGTH: Partial<Record<CustomerField, number>> = {
  name: 200,
  email: 254,
  phone: 60,
  tax_id: 32,
  company_name: 200,
  address: 255,
  city: 100,
  postal_code: 20,
  notes: 10000,
};

/** The native kinds of input the form uses (a subset of Ionic's `TextFieldTypes`). */
type InputType = 'text' | 'email' | 'tel';

const INPUT_TYPES: Partial<Record<CustomerField, InputType>> = {
  email: 'email',
  phone: 'tel',
};

type Kind = 'input' | 'select' | 'country' | 'textarea' | 'annual';
const KINDS: Partial<Record<CustomerField, Kind>> = {
  country: 'country',
  notes: 'textarea',
  source: 'select',
  lifecycle_stage: 'select',
  preferred_channel: 'select',
  birthday: 'annual',
  anniversary: 'annual',
};
const kindOf = (field: CustomerField): Kind => KINDS[field] ?? 'input';

type TextField = Exclude<CustomerField, 'is_active'>;

const sections = computed(() =>
  props.mode === 'create'
    ? [
        { id: 'essentials', more: false, fields: ESSENTIAL_FIELDS as TextField[] },
        { id: 'more', more: true, fields: MORE_FIELDS as TextField[] },
      ]
    : // A detail the card came without (null: the customers' contact details, to whoever does not see them) is not
      // edited: it stays as it is.
      [{ id: 'all', more: false, fields: ([...ESSENTIAL_FIELDS, ...MORE_FIELDS] as TextField[]).filter((field) => form.value[field] !== null) }],
);

const moreOpen = ref(false);
// A refusal of a field behind «More details» must be seen: the section opens.
watch(
  () => props.errors,
  (errors) => {
    if (MORE_FIELDS.some((field) => errors[field])) moreOpen.value = true;
  },
  { immediate: true },
);
function onToggle(event: Event): void {
  moreOpen.value = (event.target as HTMLDetailsElement).open;
}

/** The options of a select field, keeping a stored value outside the list (a card from an import). */
function optionsOf(field: TextField): { value: string; label: string }[] {
  if (field === 'lifecycle_stage') return STAGES.map((value) => ({ value, label: t(`customer.stage.${value}`) }));
  if (field === 'preferred_channel') return CHANNELS.map((value) => ({ value, label: t(`customer.channel.${value}`) }));
  const values: string[] = [...PICKABLE_SOURCES];
  if (form.value.source && !values.includes(form.value.source)) values.push(form.value.source);
  return values.map((value) => ({ value, label: t(`customer.source.${value}`) }));
}

/** The countries by their name in the page language, Spain first; the code is also searched. */
const countries = computed<ComboOption[]>(() =>
  countryOptions(locale.value).map((o) => ({ id: o.value, label: o.label, hint: o.value })),
);
/** The stored country; a code the list does not know is shown as stored and kept until changed. */
const country = computed<ComboOption | null>(() => {
  const code = form.value.country.trim();
  if (!code) return null;
  return countries.value.find((o) => o.id === code) ?? { id: code, label: countryName(code, locale.value) };
});

function set(field: CustomerField, value: unknown): void {
  form.value = { ...form.value, [field]: field === 'is_active' ? value === true : String(value ?? '') };
}

const invalid = (key: string) => ({ 'ion-invalid': !!props.errors[key], 'ion-touched': !!props.errors[key] });

const ownFields = useTemplateRef<InstanceType<typeof CustomFieldsForm>>('ownFields');

/** Whether every custom number can be sent; if not, each one is told under its field. */
const readable = (): boolean => ownFields.value?.readable() ?? true;

defineExpose({ readable });
</script>

<template>
  <div
    class="customer-form"
    :class="`customer-form--${mode}`"
  >
    <component
      :is="section.more ? 'details' : 'div'"
      v-for="section in sections"
      :key="section.id"
      :class="section.more ? 'customer-form__more' : 'customer-form__section'"
      :open="section.more ? moreOpen : undefined"
      :data-testid="section.more ? 'customer-form-more' : undefined"
      @toggle="section.more && onToggle($event)"
    >
      <summary v-if="section.more">
        {{ $t('customer.form.moreDetails') }}
      </summary>
      <div class="customer-form__fields">
        <template
          v-for="field in section.fields"
          :key="field"
        >
          <Combo
            v-if="kindOf(field) === 'country'"
            testid="customer-form-country"
            data-field="country"
            name="country"
            :model-value="country"
            :options="countries"
            :label="t(LABELS.country)"
            :error-text="errors.country"
            @update:model-value="set('country', $event?.id ?? '')"
          />
          <ion-select
            v-else-if="kindOf(field) === 'select'"
            :data-testid="`customer-form-${field}`"
            :data-field="field"
            :name="field"
            :model-value="form[field]"
            :label="t(LABELS[field])"
            label-placement="floating"
            interface="popover"
            fill="outline"
            mode="md"
            :error-text="errors[field]"
            :class="invalid(field)"
            @update:model-value="set(field, $event)"
          >
            <ion-select-option
              v-for="option in optionsOf(field)"
              :key="option.value"
              :value="option.value"
            >
              {{ option.label }}
            </ion-select-option>
          </ion-select>
          <ion-textarea
            v-else-if="kindOf(field) === 'textarea'"
            :data-testid="`customer-form-${field}`"
            :data-field="field"
            name="notes"
            class="customer-form__wide"
            :model-value="form.notes"
            :label="t(LABELS.notes)"
            label-placement="floating"
            fill="outline"
            mode="md"
            :auto-grow="true"
            :maxlength="MAX_LENGTH.notes"
            :error-text="errors.notes"
            :class="invalid('notes')"
            @update:model-value="set('notes', $event)"
          />
          <AnnualDateField
            v-else-if="kindOf(field) === 'annual'"
            :testid="`customer-form-${field}`"
            :data-field="field"
            :name="field"
            :class="{ 'customer-form__double': mode === 'edit' }"
            :model-value="String(form[field])"
            :label="t(LABELS[field])"
            :error-text="errors[field]"
            @update:model-value="set(field, $event)"
          />
          <ion-input
            v-else
            :data-testid="`customer-form-${field}`"
            :data-field="field"
            :name="field"
            :model-value="form[field]"
            :type="INPUT_TYPES[field] ?? 'text'"
            :inputmode="field === 'phone' ? 'tel' : field === 'email' ? 'email' : undefined"
            :autocomplete="field === 'name' ? 'off' : undefined"
            :label="t(LABELS[field])"
            label-placement="floating"
            fill="outline"
            mode="md"
            :maxlength="MAX_LENGTH[field]"
            :helper-text="field === 'phone' ? t('customer.form.phoneHint') : undefined"
            :error-text="errors[field]"
            :class="invalid(field)"
            :data-autofocus="field === 'name' ? '' : undefined"
            @update:model-value="set(field, $event)"
          />
        </template>
      </div>
    </component>

    <CustomFieldsForm
      v-if="mode === 'edit'"
      ref="ownFields"
      v-model="fieldValues"
      :fields="customFields"
      :errors="errors"
      testid="customer-form"
    />

    <ion-checkbox
      v-if="mode === 'edit'"
      class="customer-form__active"
      data-testid="customer-form-active"
      label-placement="end"
      justify="start"
      :checked="form.is_active"
      @ion-change="set('is_active', $event.detail.checked)"
    >
      {{ $t('customer.form.active') }}
    </ion-checkbox>
  </div>
</template>

<style scoped>
.customer-form {
  display: flex;
  flex-direction: column;
  gap: 0.7rem;
}

.customer-form__fields {
  display: flex;
  flex-direction: column;
  gap: 0.7rem;
}

/* «Edit» lays the card out in a grid, as the product's sheet did; «Add» stacks the fields. */
.customer-form--edit .customer-form__fields {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(13rem, 1fr));
  gap: 0.75rem;
  container-type: inline-size;
}

/* Once two columns fit (2 × 13rem and the gap), a birthday or an anniversary takes both: its day, month and year
   would cut their labels in one. */
@container (min-width: 26.75rem) {
  .customer-form__double {
    grid-column: span 2;
  }
}

.customer-form--edit .customer-form__wide {
  grid-column: 1 / -1;
}

/* 44 px of touch target on the summary: «Add» is used standing, with one hand. */
.customer-form__more > summary {
  cursor: pointer;
  padding: 0.6rem 0.25rem;
  min-height: 44px;
  display: flex;
  align-items: center;
  font-weight: 600;
  font-size: 0.9rem;
}

.customer-form__more > .customer-form__fields {
  margin-top: 0.7rem;
}

.customer-form__active {
  margin: 0.15rem 0.9rem 0.15rem 0;
}
</style>
