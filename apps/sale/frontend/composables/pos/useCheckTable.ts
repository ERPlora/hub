// The table of the check on the till (SALE-F19), through Tables' operations only: Sales does not require Tables.
import { type OutputOf, useCommand } from '@erplora/ui/sdk';
import { useSession } from '@erplora/ui/shell';
import { computed, type Ref, shallowRef, watch } from 'vue';

import { useAppOn } from '../../../../../base/frontend/lib/use-app-on';
import { useWindowMount } from '../../../../../base/frontend/lib/window-mount';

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
  /** «Choose table», in the page from its opening until Ionic has closed it. */
  const { open: choosingTable, mounted: tablePickerMounted, dismissed: tablePickerDismissed } = useWindowMount();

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

  const where = useCommand('table.session.by_order');
  /** Whether the check on screen sits at a table now. The live answer is enough when it names a table; when it names
   *  none, or has not come yet, Tables is asked once: the till may have heard nothing yet (just opened) or missed the
   *  check being seated again while it was behind other pages. */
  async function sitsAtTable(): Promise<boolean> {
    const id = options.orderId.value;
    if (seatOfCheck.value) return true;
    if (!followsTable.value || !id) return false;
    try {
      const found = await where.run({ order_id: id });
      return found.rows.some((row) => row.status === 'open' && !!row.table_id);
    } catch {
      // Tables could not say: counted as no table, so the till asks before leaving the check, as without Tables.
      return false;
    }
  }

  return {
    tablesOn,
    followsTable,
    tableSeat,
    tableParked,
    seatOfCheck,
    parkedOfCheck,
    choosingTable,
    tablePickerMounted,
    tablePickerDismissed,
    onSeated,
    sitsAtTable,
  };
}
