// The business's own fields in the form of a record that takes them: what `CustomFieldsForm` binds to (`values`), whether
// something is left to save (`changed`) and what «Save» adds to what it sends (`sent`). Only what the person changed is
// kept apart, so a field that arrives or changes with the form open shows its value and what was typed stays.
import { computed, type ComputedRef, ref, type WritableComputedRef } from 'vue';

import type { CustomFieldValueIn, CustomFieldValueOut } from '../operations/custom_fields';
import { sentCustomFields, typedCustomFields } from './custom-fields';
import { useBaseI18n } from './i18n';

export interface CustomFieldsFormState {
  values: WritableComputedRef<Record<string, string>>;
  changed: ComputedRef<boolean>;
  /** `field_values` with what was changed, empty without changes: the server still asks for the required ones. */
  sent: () => { field_values?: CustomFieldValueIn[] };
  /** Forgets what was typed: when the form opens. */
  reset: () => void;
}

export function useCustomFieldsForm(fields: () => readonly CustomFieldValueOut[]): CustomFieldsFormState {
  const { locale } = useBaseI18n();
  const typed = ref<Record<string, string>>({});
  const kept = computed(() => typedCustomFields(fields(), locale.value));
  const values = computed({
    get: () => ({ ...kept.value, ...Object.fromEntries(Object.entries(typed.value).filter(([id]) => id in kept.value)) }),
    set: (next) => (typed.value = Object.fromEntries(Object.entries(next).filter(([id, value]) => value !== kept.value[id]))),
  });
  const edited = computed(() => fields().filter(({ field_id: id }) => values.value[id] !== kept.value[id]));

  return {
    values,
    changed: computed(() => edited.value.length > 0),
    sent: () => (fields().length ? { field_values: sentCustomFields(edited.value, values.value, locale.value) } : {}),
    reset: () => (typed.value = {}),
  };
}
