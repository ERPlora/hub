// A form window laid out by hand that reads what the server judges each datum by (`base.operation.form`) from the model
// of the operation «Save» sends: `create` for a new record and `edit`, or `create` without it, for one that exists, both
// read as the page mounts. Its form starts a new record with `blank`, given the rules of `create`; a new record left
// untouched since the window opened starts again once the model of `create` arrives, so a window opened before it came
// still starts as the model says, and what the person typed meanwhile stays. The window's own opening fills the form.
import { type OperationRules, useOperationForm, type UseOperationForm } from '@erplora/ui/components';
import { computed, type ComputedRef, type Ref, ref, watch } from 'vue';

export interface OperationRulesOptions<T> {
  create: string;
  edit?: string;
  open: Ref<boolean>;
  /** The record the window edits; none for a new one. */
  record: () => unknown;
  blank: (rules: OperationRules) => T;
}

export interface OperationRulesOfWindow<T> {
  /** The form of `create`, which says what a new record starts with. */
  created: UseOperationForm;
  /** The rules of the operation «Save» sends. */
  rules: ComputedRef<OperationRules>;
  form: Ref<T>;
  /** A new record, as the model of `create` starts it. */
  blank: () => T;
  /** Open with the model of what it sends: from then on a change is one to keep (`useUnsavedFormOnOpen`). */
  ready: () => boolean;
}

export function useOperationRules<T>(options: OperationRulesOptions<T>): OperationRulesOfWindow<T> {
  const created = useOperationForm(options.create);
  const edited = options.edit ? useOperationForm(options.edit) : created;
  const sent = () => (options.record() ? edited : created);
  const blank = () => options.blank(created.rules.value);
  const form = ref(blank()) as Ref<T>;
  let startedWith = '';

  watch(
    () => [options.open.value, options.record()],
    () => {
      startedWith = JSON.stringify(form.value);
    },
    { flush: 'post' },
  );
  watch(created.model, (now, before) => {
    const untouched = JSON.stringify(form.value) === startedWith;
    if (options.open.value && now && !before && !options.record() && untouched) form.value = blank();
  });

  return {
    created,
    rules: computed(() => sent().rules.value),
    form,
    blank,
    ready: () => options.open.value && !!sent().model.value,
  };
}
