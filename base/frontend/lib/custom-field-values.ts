// The business's own fields in a form painted with `OperationFields` (`customFieldsModel`) that sends only what changed:
// their values by the name each goes by (what `OperationFields` binds to), whether one changed since the form opened, and
// what «Save» adds to what it sends. Only what the person changed is kept apart, so a field that arrives or changes with
// the form open shows its value and what was typed stays.
import { computed, type ComputedRef, ref, type WritableComputedRef } from 'vue';

import type { OperationFieldValue } from '@erplora/ui/components';

import type { CustomFieldValueIn, CustomFieldValueOut } from '../operations/custom_fields';
import { customFieldName, customFieldValues, sentCustomFieldValues } from './custom-fields-model';

type Values = Record<string, OperationFieldValue | undefined>;

export interface CustomFieldValues {
  values: WritableComputedRef<Values>;
  changed: ComputedRef<boolean>;
  /** `field_values` with what was changed, empty without changes: the server still asks for the required ones. */
  sent: () => { field_values?: CustomFieldValueIn[] };
  /** Forgets what was typed: when the form opens. */
  reset: () => void;
}

export function useCustomFieldValues(fields: () => readonly CustomFieldValueOut[], locale: () => string): CustomFieldValues {
  const typed = ref<Values>({});
  const opened = computed(() => customFieldValues(fields(), locale()));
  const values = computed<Values>({
    get: () => ({ ...opened.value, ...Object.fromEntries(Object.entries(typed.value).filter(([name]) => name in opened.value)) }),
    set: (next) => (typed.value = Object.fromEntries(Object.entries(next).filter(([name, value]) => value !== opened.value[name]))),
  });
  const edited = computed(() => fields().filter(({ field_id: id }) => customFieldName(id) in typed.value));

  return {
    values,
    changed: computed(() => edited.value.length > 0),
    sent: () => (fields().length ? { field_values: sentCustomFieldValues(edited.value, values.value, locale()) } : {}),
    reset: () => (typed.value = {}),
  };
}
