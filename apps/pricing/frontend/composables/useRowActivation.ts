// `useRowActivation(op)`: «Activate» of a row in one of Pricing's tables, which runs at once without asking. The tap
// marks the row as being activated in the table's live list, an optimistic overlay of the SDK that stays until the
// server lists the row anew and goes if it refuses. The row is `busy` all that time, the table's `loading` for its
// button, so a tap a tablet repeats sends nothing more, also between the answer and the new list: a second activation
// would come back refused as already active. The refusal stays in `error` for the table to say.
import { type ApiError, useCommand } from '@erplora/ui/sdk';
import type { Ref } from 'vue';

type Row = { id: string };

export interface RowActivation {
  activate(row: Row): Promise<void>;
  busy(row: Row): boolean;
  /** Why the server refused the last activation; `null` once another starts. */
  error: Ref<ApiError | null>;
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

  async function activate(row: Row): Promise<void> {
    try {
      await command.run({ id: row.id });
    } catch {
      // The refusal is in `error`, said above the table.
    }
  }

  return { activate, busy: (row) => 'activating' in row, error: command.error };
}
