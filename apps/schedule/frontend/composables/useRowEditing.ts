// What Schedule's two lists, special days and temporary changes, do alike with their rows: who may add, correct and
// delete, the row actions that follow, the form for a new row or the one being corrected, and the delete asked first,
// whose refusal is said above the table (no dialog is open by then).
import type { DataTableAction } from '@erplora/ui/components';
import { useCommand } from '@erplora/ui/sdk';
import { useSession } from '@erplora/ui/shell';
import { computed, type Ref, ref } from 'vue';

import { useT } from './useT';

type DeleteOperation = 'schedule.special_day.delete' | 'schedule.override.delete';

const failed = (failure: unknown): string => (failure instanceof Error ? failure.message : String(failure));

/** The delete asked first: the row in question, whether the question is open, and the call. */
function useAskedDelete<Row extends { id: string }>(operation: DeleteOperation, pageError: Ref<string>) {
  const deleting = ref(null) as Ref<Row | null>;
  const deleteOpen = ref(false);
  const removal = useCommand(operation);

  function ask(row: Row): void {
    deleting.value = row;
    deleteOpen.value = true;
  }

  async function remove(): Promise<void> {
    const row = deleting.value;
    if (!row) return;
    try {
      await removal.run({ id: row.id });
    } catch (failure) {
      pageError.value = failed(failure);
    } finally {
      deleteOpen.value = false;
    }
  }

  return { deleting, deleteOpen, removal, ask, remove };
}

export function useRowEditing<Row extends { id: string }>(deleteOperation: DeleteOperation) {
  const session = useSession();
  const t = useT();
  const canAdd = computed(() => session.can('schedule.add'));
  const canChange = computed(() => session.can('schedule.change'));
  const canDelete = computed(() => session.can('schedule.delete'));
  const pageError = ref('');
  const editing = ref(null) as Ref<Row | null>;
  const formOpen = ref(false);
  const { ask, ...asked } = useAskedDelete<Row>(deleteOperation, pageError);

  const actions = computed<DataTableAction<Row>[]>(() => [
    ...(canChange.value ? [{ id: 'edit', label: t('schedule.actions.edit'), icon: 'create-outline' }] : []),
    ...(canDelete.value ? [{ id: 'delete', label: t('schedule.actions.delete'), icon: 'trash-outline', color: 'danger' }] : []),
  ]);

  function openForm(row: Row | null): void {
    if (row ? !canChange.value : !canAdd.value) return;
    pageError.value = '';
    editing.value = row;
    formOpen.value = true;
  }

  function onAction({ actionId, row }: { actionId: string; row: Row }): void {
    pageError.value = '';
    if (actionId === 'edit') openForm(row);
    else if (actionId === 'delete' && canDelete.value) ask(row);
  }

  return { canAdd, canChange, canDelete, actions, pageError, editing, formOpen, openForm, onAction, ...asked };
}
