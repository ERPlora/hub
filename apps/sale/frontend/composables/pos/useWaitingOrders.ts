// The orders a table's customers sent from its QR that wait for the staff (ONLINE_ORDER-F05), read from Online orders by
// the name of its list while that app is on and the person may see its orders: Sales does not require it. An order
// blinks until its table is tapped on this device, on «Choose table»; the tapped orders are the till's, kept for the tab.
import type { OutputOf } from '@erplora/ui/sdk';
import { computed, shallowRef } from 'vue';

import { useLiveAllRows } from '../../../../../base/frontend/lib/live-all-rows';
import { useAppOn } from '../../../../../base/frontend/lib/use-app-on';

export type WaitingOrder = OutputOf<'online_order.order.list'>['rows'][number];

const seen = shallowRef<ReadonlySet<string>>(new Set());

export function useWaitingOrders() {
  const list = useAppOn('online_order', 'online_order.view_order').value ? useLiveAllRows('online_order.order.list') : null;
  const orders = computed(() => (list?.rows.value ?? []).filter((order) => order.channel === 'dine_in' && !!order.table_id));
  const unseen = computed(() => orders.value.filter((order) => !seen.value.has(order.id)));

  return {
    orders,
    ofTable: (tableId: string) => orders.value.filter((order) => order.table_id === tableId),
    blinks: (tableId: string) => unseen.value.some((order) => order.table_id === tableId),
    anyBlinks: computed(() => unseen.value.length > 0),
    see(tapped: readonly { id: string }[]): void {
      seen.value = new Set([...seen.value, ...tapped.map((order) => order.id)]);
    },
  };
}
