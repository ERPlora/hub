<script setup lang="ts">
// The card's form (CUSTOMER-F01, F04, F11), one for «Add» and «Edit» (WORKBOOK «Un solo formulario de ficha»), with the
// fields, labels, controls and rules of its operation's model (`form`): name, phone, email, tax id and company in sight;
// the rest behind «More details» (a native <details>, closed, as in the product) when adding; in «Edit» everything at
// once in a grid, then the business's custom fields with the same controls, and «Active». The parent owns the values
// (`v-model`, `v-model:field-values`) and the submit; the server validates and its 422 comes back in `errors`, painted
// under its field («More details» opens when the field is in there). A number that cannot be read is told by
// `readable()`, and the parent does not save. Three kinds of field keep a control of the card's own: the country, the
// shared Combo that finds one of ~250 countries by its name or its code; the birthday and the anniversary, a day and a
// month and the year only if known (AnnualDateField); and the source, which offers the ones a person picks and keeps
// «Import» on a card that came from one.
import {
  Combo,
  type ComboOption,
  type OperationFieldValue,
  OperationFields,
  type OperationFormField,
  operationFormOf,
  type UseOperationForm,
} from '@erplora/ui/components';
import { IonSelect, IonSelectOption } from '@ionic/vue';
import { computed, ref, useTemplateRef, watch } from 'vue';

import AnnualDateField from './AnnualDateField.vue';
import { countryName, countryOptions } from '../lib/countries';
import { type CustomerFields, ESSENTIAL_FIELDS, MORE_FIELDS, PICKABLE_SOURCES } from '../lib/customerForm';
import { useCustomerI18n } from '../lib/useCustomerI18n';
import { customFieldsModel } from '../../../../base/frontend/lib/custom-fields-model';
import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import type { CustomFieldValueOut } from '../../../../base/frontend/operations/custom_fields';

const values = defineModel<CustomerFields>({ required: true });
const fieldValues = defineModel<Record<string, OperationFieldValue | undefined>>('fieldValues', { default: () => ({}) });
const props = withDefaults(
  defineProps<{
    /** The model of the operation the form is sent with. */
    form: UseOperationForm;
    mode: 'create' | 'edit';
    /** Per-field messages of the last refusal (`phone`, `field_values.<id>`…). */
    errors?: Record<string, string>;
    /** The contact the card came without (edit only): not edited, it stays as it is. */
    unseen?: readonly string[];
    /** The business's active custom fields (edit only). */
    customFields?: readonly CustomFieldValueOut[];
  }>(),
  { errors: () => ({}), unseen: () => [], customFields: () => [] },
);

const { locale } = useCustomerI18n();
const base = useBaseI18n();

const ANNUAL = ['birthday', 'anniversary'] as const;
const ACTIVE = ['is_active'];
const ready = computed(() => !!props.form.model.value);

const sections = computed(() => {
  if (props.mode === 'edit') {
    return [{ id: 'all', more: false, fields: [...ESSENTIAL_FIELDS, ...MORE_FIELDS].filter((field) => !props.unseen.includes(field)) }];
  }
  // Until its form is read, the first part says so and «More details» waits.
  const essentials = { id: 'essentials', more: false, fields: ESSENTIAL_FIELDS };
  return ready.value ? [essentials, { id: 'more', more: true, fields: MORE_FIELDS }] : [essentials];
});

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

function set(field: string, value: OperationFieldValue): void {
  values.value = { ...values.value, [field]: value };
}
const invalid = (error: string | undefined) => ({ 'ion-invalid': !!error, 'ion-touched': !!error });

/** The sources a person picks, named as the server names them, and the one the card keeps when it is none of them. */
function sourcesOf(field: OperationFormField): { value: string; label: string }[] {
  const held = String(values.value.source ?? field.default ?? '');
  const offered: string[] = [...PICKABLE_SOURCES];
  if (held && !offered.includes(held)) offered.push(held);
  return offered.map((value) => ({ value, label: field.options.find((option) => option.value === value)?.label ?? value }));
}

/** The countries by their name in the page language, Spain first; the code is also searched. */
const countries = computed<ComboOption[]>(() => countryOptions(locale.value).map((o) => ({ id: o.value, label: o.label, hint: o.value })));
/** The stored country; a code the list does not know is shown as stored and kept until changed. */
const country = computed<ComboOption | null>(() => {
  const code = String(values.value.country ?? '').trim();
  if (!code) return null;
  return countries.value.find((o) => o.id === code) ?? { id: code, label: countryName(code, locale.value) };
});

const own = operationFormOf(() => customFieldsModel('customer.customer.update', props.customFields));
const parts = useTemplateRef<InstanceType<typeof OperationFields>[]>('parts');
const ownFields = useTemplateRef<InstanceType<typeof OperationFields>>('ownFields');

/** Whether every number can be sent; if not, each one is told under its field. */
const readable = (): boolean => [...(parts.value ?? []), ...(ownFields.value ? [ownFields.value] : [])].map((one) => one.readable()).every(Boolean);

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
      <OperationFields
        ref="parts"
        v-model="values"
        class="customer-form__fields"
        :layout="mode === 'edit' ? 'grid' : 'stack'"
        :form="form"
        :only="section.fields"
        testid="customer-form"
        :field-errors="errors"
      >
        <template #field-country="{ field, error }">
          <Combo
            testid="customer-form-country"
            :name="field.name"
            :model-value="country"
            :options="countries"
            :label="field.label"
            :error-text="error"
            @update:model-value="set('country', $event?.id ?? '')"
          />
        </template>
        <template
          v-for="day in ANNUAL"
          :key="day"
          #[`field-${day}`]="{ field, error }"
        >
          <AnnualDateField
            :testid="`customer-form-${day}`"
            :name="field.name"
            :class="{ 'customer-form__double': mode === 'edit' }"
            :model-value="String(values[day] ?? '')"
            :label="field.label"
            :error-text="error"
            @update:model-value="set(day, $event)"
          />
        </template>
        <template #field-source="{ field, error }">
          <ion-select
            data-testid="customer-form-source"
            :name="field.name"
            :value="String(values.source ?? field.default ?? '')"
            :label="field.label"
            label-placement="floating"
            interface="popover"
            fill="outline"
            mode="md"
            :error-text="error"
            :class="invalid(error)"
            @ion-change="set('source', $event.detail.value)"
          >
            <ion-select-option
              v-for="option in sourcesOf(field)"
              :key="option.value"
              :value="option.value"
            >
              {{ option.label }}
            </ion-select-option>
          </ion-select>
        </template>
      </OperationFields>
    </component>

    <section
      v-if="mode === 'edit' && ready && customFields.length"
      data-testid="customer-form-custom-fields"
    >
      <h3>{{ base.t('base.customFields.title') }}</h3>
      <OperationFields
        ref="ownFields"
        v-model="fieldValues"
        layout="grid"
        :form="own"
        testid="customer-form"
        :field-errors="errors"
      />
    </section>

    <OperationFields
      v-if="mode === 'edit' && ready"
      v-model="values"
      class="customer-form__active"
      :form="form"
      :only="ACTIVE"
      testid="customer-form"
      :field-errors="errors"
    />
  </div>
</template>

<style scoped>
.customer-form {
  display: flex;
  flex-direction: column;
  gap: 0.7rem;
}

.customer-form__fields {
  gap: 0.7rem;
}

/* «Edit» lays the card out in the form's grid, as the product's sheet did; «Add» stacks the fields. */
.customer-form--edit .customer-form__fields {
  gap: 0.75rem;
}

/* Once two columns fit (2 × 13rem and the gap), a birthday or an anniversary takes both: its day, month and year
   would cut their labels in one. */
@container (min-width: 26.75rem) {
  .customer-form__double {
    grid-column: span 2;
  }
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

h3 {
  margin: 0.25rem 0 0.5rem;
  font-size: 1rem;
}

.customer-form__active {
  margin: 0.15rem 0.9rem 0.15rem 0;
}
</style>
