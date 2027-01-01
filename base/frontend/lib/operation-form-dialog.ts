// A form window whose fields are the model of its operation (`OperationFields` in a `FormModal`): the model is read as
// the page mounts, and each opening starts its values from `start`, given the model's rules (`rules.blank()` for a new
// record, the record's own values for one that exists). A window opened before its form arrived starts once it comes,
// and one open when another record comes starts from that one. Its `canDismiss` asks «Discard changes?» only once
// something changed since it opened (`useUnsavedFormOnOpen`).
import { type OperationFieldValue, type OperationRules, useOperationForm, type UseOperationForm } from '@erplora/ui/components';
import { type MaybeRefOrGetter, type Ref, ref, toValue, watch } from 'vue';

import { useUnsavedFormOnOpen } from './unsaved-changes';

export type OperationFormValues = Record<string, OperationFieldValue | undefined>;

export interface OperationFormDialogOptions {
  operation: MaybeRefOrGetter<string>;
  open: Ref<boolean>;
  /** The `testid` of the window's fields, where Back tells its overlay apart. */
  inside: string;
  start: (rules: OperationRules) => OperationFormValues;
  /** The record the window edits, when it has one: another one starts it again. */
  record?: () => unknown;
  /** What else each opening starts again (the last refusal, an attempt). */
  onOpen?: () => void;
}

export interface OperationFormDialog {
  form: UseOperationForm;
  values: Ref<OperationFormValues>;
  /** The `canDismiss` of its `FormModal`. */
  canDismiss: () => Promise<boolean>;
}

export function useOperationFormDialog(options: OperationFormDialogOptions): OperationFormDialog {
  const form = useOperationForm(options.operation);
  const values = ref<OperationFormValues>({});
  const { open } = options;

  function reset(): void {
    values.value = options.start(form.rules.value);
    options.onOpen?.();
  }

  watch(
    () => [open.value, options.record?.()] as const,
    ([isOpen]) => {
      if (isOpen) reset();
    },
    { immediate: true },
  );
  watch(form.model, (model, before) => {
    if (open.value && model && !before) reset();
  });

  const canDismiss = useUnsavedFormOnOpen(options.inside, values, () => toValue(open) && !!form.model.value);
  return { form, values, canDismiss };
}
