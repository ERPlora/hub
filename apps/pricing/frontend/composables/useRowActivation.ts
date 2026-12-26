// `useRowActivation(op)`: «Activate» of a row in one of Pricing's tables, which runs at once without asking. The tap
// marks the row as being activated in the table's live list, an optimistic overlay of the SDK that stays until the
// server lists the row anew and goes if it refuses. The row is `busy` all that time, the table's `loading` for its
// button, so a tap a tablet repeats sends nothing more, also between the answer and the new list: a second activation
// would come back refused as already active. What the row is now, or a refusal, is said in a toast, which leaves the table
// where it is.
import { useCommand } from '@erplora/ui/sdk';
import { toastError } from '@erplora/ui/shell';

import { sayRowChanged } from '../../../../base/frontend/lib/row-changed';
import { useT } from './useT';

type Row = { id: string };
type NamedRow = Row & { name: string };

export interface RowActivation {
  activate(row: NamedRow): Promise<void>;
  busy(row: Row): boolean;
}

/** `page` with the row `id` marked as being activated; nothing before the list's first result or without an id. */
function marked<P extends { rows: Row[] }>(page: P | undefined, id: string | undefined): P | undefined {
  if (!page || id === undefined) return undefined;
  return { ...page, rows: page.rows.map((row) => (row.id === id ? { ...row, activating: true } : row)) };
}

function activation(op: 'pricing.price_list.activate' | 'pricing.rule.activate') {
  return op === 'pricing.rule.activate'
    ? useCommand(op, { optimistic: { 'pricing.rule.list': (current, input) => marked(current, input.id) } })
    : useCommand(op, { optimistic: { 'pricing.price_list.list': (current, input) => marked(current, input.id) } });
}

export function useRowActivation(op: 'pricing.price_list.activate' | 'pricing.rule.activate'): RowActivation {
  const command = activation(op);
  const t = useT();

  async function activate(row: NamedRow): Promise<void> {
    try {
      await command.run({ id: row.id });
    } catch {
      toastError(command.error.value?.message || t('pricing.lists.rowError'));
      return;
    }
    sayRowChanged(row.name, t('pricing.state.active'), t);
  }

  return { activate, busy: (row) => 'activating' in row };
}
