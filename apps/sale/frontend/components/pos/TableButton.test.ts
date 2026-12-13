// The table button of the check's bar (SALE-F19), before the customer's: an icon-only grid that opens
// «Choose table». With a table on the check it turns the primary colour and names the table. While a table's order from
// its QR waits unseen on this device (ONLINE_ORDER-F05), it carries the same signal as that table in the picker.
import type { SessionMe } from '@erplora/ui/shell';
import { HubIcon } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import { click, mountComposable, mountSale } from '../../__tests__/mount-sale';
import { useWaitingOrders } from '../../composables/pos/useWaitingOrders';
import { ORDERS, orderPage, SERVER, waitingOrder } from './__tests__/waiting-orders';
import TableButton from './TableButton.vue';
import source from './TableButton.vue?raw';
import WaitingMark from './WaitingMark.vue';

async function setup(props: Record<string, unknown> = {}, locale: 'en' | 'es' = 'en', session?: SessionMe) {
  return mountSale(TableButton, { props: { tableNumber: null, ...props }, locale, session });
}

describe('TableButton', () => {
  it('without a table it offers to assign one, and a tap opens the picker', async () => {
    const m = await setup({}, 'es');
    const trigger = m.find('pos-table-trigger');
    expect(trigger.attributes('aria-label')).toBe('Asignar mesa');
    expect(trigger.attributes('title')).toBe('Asignar mesa');
    expect(trigger.classes()).not.toContain('pos-table-trigger--assigned');
    expect(trigger.findComponent(HubIcon).props('name')).toBe('ion:grid-outline');
    await click(trigger.element);
    expect(m.wrapper.emitted('open')).toHaveLength(1);
  });

  it('with a table it is the primary colour and names it', async () => {
    const m = await setup({ tableNumber: '4' });
    const trigger = m.find('pos-table-trigger');
    expect(trigger.attributes('aria-label')).toBe('Assign table: Table 4');
    expect(trigger.attributes('title')).toBe('Assign table: Table 4');
    expect(trigger.classes()).toContain('pos-table-trigger--assigned');
  });

  it('gives the table trigger a 44px touch target on coarse-pointer devices', () => {
    expect(source).toMatch(
      /@media \(pointer: coarse\)\s*\{\s*\.pos-table-trigger\s*\{[^}]*min-width: 44px;[^}]*min-height: 44px;/s,
    );
  });

  it('carries the waiting signal while a table’s order waits unseen here, and drops it once that table is tapped', async () => {
    const m = await setup({}, 'es', SERVER);
    await m.live();
    const trigger = () => m.find('pos-table-trigger');
    const mark = () => m.wrapper.findComponent(WaitingMark);
    expect(mark().props()).toEqual({ blink: false, waiting: false, label: undefined });
    const order = waitingOrder({ table_id: 'tb1' });
    await m.result(ORDERS, orderPage([order]));
    expect(mark().props()).toEqual({ blink: true, waiting: true, label: undefined });
    expect(trigger().attributes('aria-label')).toBe('Asignar mesa · Pedido por aceptar');
    expect(trigger().attributes('title')).toBe('Asignar mesa · Pedido por aceptar');
    await mountComposable(() => useWaitingOrders().see([order]), { session: SERVER });
    expect(mark().props()).toEqual({ blink: false, waiting: false, label: undefined });
    expect(trigger().attributes('aria-label')).toBe('Asignar mesa');
  });
});
