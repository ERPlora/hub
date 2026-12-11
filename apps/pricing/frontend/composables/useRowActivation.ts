// `useRowActivation(op)`: «Activate» of a row in one of Pricing's tables, which runs at once without asking. While it
// is on its way the row is `busy`, the table's `loading` for its button, so a tap a tablet repeats does not send it a
// second time (the second would be refused as already active). A refusal stays in `error` for the table to say.
import { type ApiError, useCommand } from '@erplora/ui/sdk';
import { reactive, type Ref, shallowRef } from 'vue';

type ActivateOp = 'pricing.price_list.activate' | 'pricing.rule.activate';
type Row = { id: string };

export interface RowActivation {
  activate(row: Row): Promise<void>;
  busy(row: Row): boolean;
  /** Why the last activation was refused; `null` once a new one starts. */
  error: Ref<ApiError | null>;
}

export function useRowActivation(op: ActivateOp): RowActivation {
  const command = useCommand(op);
  const activating = reactive(new Set<string>());
  const error = shallowRef<ApiError | null>(null);

  async function activate(row: Row): Promise<void> {
    activating.add(row.id);
    error.value = null;
    try {
      await command.run({ id: row.id });
    } catch {
      error.value = command.error.value;
    } finally {
      activating.delete(row.id);
    }
  }

  return { activate, busy: (row) => activating.has(row.id), error };
}
