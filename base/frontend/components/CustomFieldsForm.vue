<script setup lang="ts">
// The business's own fields on the form of a record that takes them, each with its own control: the form of any app
// puts this block after its own fields. The parent owns the values (`v-model`, by the field's id: open them with
// `typedCustomFields` and send them with `sentCustomFields`) and the submit. A number is typed in a text box with the
// decimal keyboard; one that holds no number («tres») is told by `readable()` under its field, worded as the server's
// refusal, and one that reads two ways («1.250») by the field itself: in both the parent does not save.
import { DateField, DecimalInput, readFigure } from '@erplora/ui/components';
import { IonCheckbox, IonInput, IonSelect, IonSelectOption, IonTextarea } from '@ionic/vue';
import { computed, ref } from 'vue';

import { useBaseI18n } from '../lib/i18n';
import type { CustomFieldValueOut } from '../operations/custom_fields';

const values = defineModel<Record<string, string>>({ required: true });
const props = withDefaults(
  defineProps<{
    fields: readonly CustomFieldValueOut[];
    /** The messages of the last refusal, by `field_values.<id>`. */
    errors?: Record<string, string>;
    /** The record's form: the block is `<testid>-custom-fields` and each control `<testid>-field-<id>`. */
    testid?: string;
  }>(),
  { errors: () => ({}), testid: 'record-form' },
);

const { t, locale } = useBaseI18n();

/** The numbers the browser could not read at the last «Save», by the key the server would refuse them under. */
const unread = ref<Record<string, string>>({});
const shown = computed<Record<string, string>>(() => ({ ...props.errors, ...unread.value }));
/** A save was tried: a number that reads two ways says so. */
const tried = ref(false);

function set(fieldId: string, value: unknown): void {
  values.value = { ...values.value, [fieldId]: String(value ?? '') };
}

/** A select's options, keeping the one the record holds after it was taken out of the field: it stays until changed. */
function optionsOf(field: CustomFieldValueOut): string[] {
  return field.value && !field.options.includes(field.value) ? [...field.options, field.value] : field.options;
}

const labelOf = (field: CustomFieldValueOut): string => (field.is_required ? `${field.name} *` : field.name);
const errorOf = (field: CustomFieldValueOut): string | undefined => shown.value[`field_values.${field.field_id}`];
const invalid = (field: CustomFieldValueOut) => ({ 'ion-invalid': !!errorOf(field), 'ion-touched': !!errorOf(field) });

/** Whether every number can be sent (an empty one clears its field); if not, each one is told under its field. */
function readable(): boolean {
  const refused = props.fields
    .filter((field) => field.field_type === 'number')
    .map((field) => ({ field, read: readFigure(values.value[field.field_id] ?? '', locale.value) }))
    .filter(({ read }) => !read.ok);
  unread.value = Object.fromEntries(
    refused
      .filter(({ read }) => !read.ok && read.reason === 'not_figure')
      .map(({ field }) => [`field_values.${field.field_id}`, t('base.customFields.invalidNumber')]),
  );
  tried.value = true;
  return refused.length === 0;
}

defineExpose({ readable });
</script>

<template>
  <section
    v-if="fields.length"
    :data-testid="`${testid}-custom-fields`"
  >
    <h3>{{ t('base.customFields.title') }}</h3>
    <div class="custom-fields">
      <template
        v-for="field in fields"
        :key="field.field_id"
      >
        <ion-select
          v-if="field.field_type === 'select'"
          :data-testid="`${testid}-field-${field.field_id}`"
          :model-value="values[field.field_id] ?? ''"
          :label="labelOf(field)"
          label-placement="floating"
          interface="popover"
          fill="outline"
          mode="md"
          :error-text="errorOf(field)"
          :class="invalid(field)"
          @update:model-value="set(field.field_id, $event)"
        >
          <ion-select-option
            v-for="option in optionsOf(field)"
            :key="option"
            :value="option"
          >
            {{ option }}
          </ion-select-option>
        </ion-select>
        <ion-textarea
          v-else-if="field.field_type === 'textarea'"
          :data-testid="`${testid}-field-${field.field_id}`"
          :model-value="values[field.field_id] ?? ''"
          :label="labelOf(field)"
          label-placement="floating"
          fill="outline"
          mode="md"
          :auto-grow="true"
          :error-text="errorOf(field)"
          :class="invalid(field)"
          @update:model-value="set(field.field_id, $event)"
        />
        <DateField
          v-else-if="field.field_type === 'date'"
          :testid="`${testid}-field-${field.field_id}`"
          :model-value="values[field.field_id] ?? ''"
          :label="labelOf(field)"
          :required="field.is_required"
          :error-text="errorOf(field)"
          @update:model-value="set(field.field_id, $event)"
        />
        <div
          v-else-if="field.field_type === 'boolean'"
          class="custom-fields__check"
        >
          <ion-checkbox
            :data-testid="`${testid}-field-${field.field_id}`"
            label-placement="end"
            justify="start"
            :checked="values[field.field_id] === 'true'"
            @ion-change="set(field.field_id, $event.detail.checked ? 'true' : 'false')"
          >
            {{ labelOf(field) }}
          </ion-checkbox>
          <p
            v-if="errorOf(field)"
            class="custom-fields__error"
            role="alert"
          >
            {{ errorOf(field) }}
          </p>
        </div>
        <DecimalInput
          v-else-if="field.field_type === 'number'"
          thousands
          :testid="`${testid}-field-${field.field_id}`"
          :model-value="values[field.field_id] ?? ''"
          :label="labelOf(field)"
          :error-text="errorOf(field)"
          :show-error="tried"
          @update:model-value="set(field.field_id, $event)"
        />
        <ion-input
          v-else
          :data-testid="`${testid}-field-${field.field_id}`"
          :model-value="values[field.field_id] ?? ''"
          type="text"
          :label="labelOf(field)"
          label-placement="floating"
          fill="outline"
          mode="md"
          :error-text="errorOf(field)"
          :class="invalid(field)"
          @update:model-value="set(field.field_id, $event)"
        />
      </template>
    </div>
  </section>
</template>

<style scoped>
h3 {
  margin: 0.25rem 0 0.5rem;
  font-size: 1rem;
}

.custom-fields {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(13rem, 1fr));
  gap: 0.75rem;
}

.custom-fields__check {
  display: flex;
  flex-direction: column;
  justify-content: center;
}

.custom-fields__error {
  margin: 0.25rem 0 0;
  color: var(--ion-color-danger);
  font-size: 0.75rem;
}
</style>
