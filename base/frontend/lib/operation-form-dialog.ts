// A form window whose fields are the model of its operation (`OperationFields` in a `FormModal`): the form of `create`
// and, for a window that also edits a record, that of `edit` for a record that exists, both read as the page mounts so
// either opens with its own. Each opening starts its values from `start`, given the rules of the form it paints
// (`rules.blank()` for a new record, the record's own values for one that exists). A window opened before its form
// arrived starts once it comes, and one open when another record comes starts from that one. Its `canDismiss` asks
// «Discard changes?» only once something changed since it opened (`useUnsavedFormOnOpen`): its values, or what else
// the window holds (`held`).
import { type OperationFieldValue, type OperationRules, useOperationForm, type UseOperationForm } from '@erplora/ui/components';
import { computed, type Ref, ref, watch } from 'vue';

import { useUnsavedFormOnOpen } from './unsaved-changes';

export type OperationFormValues = Record<string, OperationFieldValue | undefined>;

export interface OperationFormDialogOptions {
  /** The operation a new record is made with. */
  create: string;
  /** The one a record that exists is changed with, when its form is its own; without it, the form of `create`. */
  edit?: string;
  open: Ref<boolean>;
  /** The `testid` of the window's fields, where Back tells its overlay apart. */
  inside: string;
  start: (rules: OperationRules) => OperationFormValues;
  /** The record the window edits; none for a new one. Another one starts it again. */
  record?: () => unknown;
  /** What else each opening starts again (the last refusal, an attempt). */
  onOpen?: () => void;
  /** What else the window holds that the person changes, beside the fields of its form. */
  held?: () => unknown;
}

export interface OperationFormDialog {
  /** The form it paints: the edit's for a record, the create's otherwise. */
  form: UseOperationForm;
  /** The form of `create`, which says what a new record starts with. */
  created: UseOperationForm;
  values: Ref<OperationFormValues>;
  /** The `canDismiss` of its `FormModal`. */
  canDismiss: () => Promise<boolean>;
}

function shownOf(created: UseOperationForm, edited: UseOperationForm, record: () => unknown): UseOperationForm {
  const current = () => (record() ? edited : created);
  return {
    model: computed(() => current().model.value),
    status: computed(() => current().status.value),
    error: computed(() => current().error.value),
    rules: computed(() => current().rules.value),
    retry: () => current().retry(),
  };
}

export function useOperationFormDialog(options: OperationFormDialogOptions): OperationFormDialog {
  const created = useOperationForm(options.create);
  const edited = options.edit ? useOperationForm(options.edit) : created;
  const record = options.record ?? (() => null);
  const form = shownOf(created, edited, () => !!record());
  const values = ref<OperationFormValues>({});
  const { open } = options;

  function reset(): void {
    values.value = options.start(form.rules.value);
    options.onOpen?.();
  }

  watch(
    () => [open.value, record()] as const,
    ([isOpen]) => {
      if (isOpen) reset();
    },
    { immediate: true },
  );
  watch(form.model, (model, before) => {
    if (open.value && model && !before) reset();
  });

  const unsaved = () => [values.value, options.held?.()];
  const canDismiss = useUnsavedFormOnOpen(options.inside, unsaved, () => open.value && !!form.model.value);
  return { form, created, values, canDismiss };
}
