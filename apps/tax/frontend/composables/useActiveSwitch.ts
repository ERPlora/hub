// Deactivating and restoring a row of a list of Taxes that keeps what is deactivated (Rules, Categories).
import { toastError } from '@erplora/ui/shell';
import { ref, shallowRef } from 'vue';

interface Command<Input> {
  run: (input: Input) => Promise<unknown>;
  error: { value: unknown };
}

export interface ActiveSwitchOptions<Row, Input> {
  deactivation: Command<Input>;
  activation: Command<Input>;
  /** What the server names the row by: a rule by its id, a category by its key. */
  refOf: (row: Row) => Input;
  idOf: (row: Row) => string;
}

export function useActiveSwitch<Row, Input>(options: ActiveSwitchOptions<Row, Input>) {
  const { deactivation, activation, refOf, idOf } = options;
  /** The row being restored: its action is busy meanwhile. */
  const restoring = ref<string | null>(null);
  const deactivating = shallowRef<Row | null>(null);
  const confirmOpen = ref(false);

  /** «Deactivate» asks first: the question opens, with no refusal of a former attempt. */
  function askToDeactivate(row: Row): void {
    deactivating.value = row;
    deactivation.error.value = null;
    confirmOpen.value = true;
  }

  async function deactivate(): Promise<void> {
    const row = deactivating.value;
    if (!row) return;
    try {
      await deactivation.run(refOf(row));
    } catch {
      return; // The question shows its refusal.
    }
    confirmOpen.value = false;
  }

  /** «Restore» needs no confirmation, as it undoes; a refusal is a toast, as the row has no dialog to say it. */
  async function restore(row: Row): Promise<void> {
    restoring.value = idOf(row);
    try {
      await activation.run(refOf(row));
    } catch (err) {
      toastError(err instanceof Error ? err.message : String(err));
    } finally {
      restoring.value = null;
    }
  }

  return { restoring, confirmOpen, askToDeactivate, deactivate, restore };
}
