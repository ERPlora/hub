// The table of the check on the till (SALE-F19), through Tables' operations only: Sales does not require Tables.
import type { OutputOf } from '@erplora/ui/sdk';
import { useSession } from '@erplora/ui/shell';
import { computed, type Ref, shallowRef, watch } from 'vue';

import { useAppOn } from '../../../../../base/frontend/lib/use-app-on';

export type TableCheck = OutputOf<'table.session.by_order'>['rows'][number];

export interface CheckTableOptions {
  /** The check on the till; `null` with none. */
  orderId: Readonly<Ref<string | null>>;
  /** Puts on the till a check Tables opened for the table. */
  open: (id: string) => void;
}

export function useCheckTable(options: CheckTableOptions) {
  const session = useSession();
  const seesTables = useAppOn('table', 'table.view_table');
  /** «Choose table» is offered: Tables on in this business, and the right to see its tables and to seat. */
  const tablesOn = computed(() => seesTables.value && session.can('table.add_session'));
  /** The check's table is followed: Tables offered, the right to see its table checks, and a check. */
  const followsTable = computed(() => tablesOn.value && session.can('table.view_session') && !!options.orderId.value);
  const tableSeat = shallowRef<TableCheck | null>(null);
  const tableParked = shallowRef<TableCheck | null>(null);
  const seatOfCheck = computed(() => (followsTable.value ? tableSeat.value : null));
  const parkedOfCheck = computed(() => (followsTable.value ? tableParked.value : null));
  const choosingTable = shallowRef(false);

  watch(options.orderId, () => {
    tableSeat.value = null;
    tableParked.value = null;
  });

  /** Seated: a check Tables opened for the table (there was none on screen) goes on the till; the check on screen
   *  stays, retitled by Tables. */
  function onSeated(check: { order_id: string | null }): void {
    const id = check.order_id;
    if (!id || id === options.orderId.value) return;
    options.open(id);
  }

  return { tablesOn, followsTable, tableSeat, tableParked, seatOfCheck, parkedOfCheck, choosingTable, onSeated };
}
