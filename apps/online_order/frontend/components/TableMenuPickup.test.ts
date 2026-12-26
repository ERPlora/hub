// The page to order ahead for pickup (ONLINE_ORDER-F09): the table's page without a code. The same menu and order, with
// «Pickup» above the menu instead of a table, and the order asks the customer's name, phone and pickup time before it is
// sent. The server's reason for a field shows under that field and the order stays to be sent again; once sent, it
// shows as pending above the menu.
import { ApiError } from '@erplora/ui/sdk';
import { beforeEach, describe, expect, it } from 'vitest';

import { pick } from '../../../../base/frontend/__tests__/date-time-fields';
import { addDish, type MenuPage, MENU, setup, setupPickup } from '../__tests__/menu-page';
import { click, ionValue, settle } from '../__tests__/mount-online-order';
import { words } from '../__tests__/table-page';
import type { PublicMenuOut } from '../operations';

const PICKUP_MENU: PublicMenuOut = { ...MENU, table_number: null, zone_name: null };

beforeEach(() => sessionStorage.clear());

const pickupPage = (locale: 'en' | 'es' = 'en') => setupPickup(PICKUP_MENU, locale);

async function fillAndSend(s: MenuPage) {
  await addDish(s, 'p2');
  await click(s.inDoc('oo-order-view'));
  await ionValue(s.inDoc('oo-pickup-name'), 'Ana García', 'ionInput');
  await ionValue(s.inDoc('oo-pickup-phone'), '600 111 222', 'ionInput');
  await pick(s.inDoc('oo-pickup-time')!, '13:30');
  await click(s.inDoc('oo-order-sheet-submit'));
  await settle();
}

describe('TableMenu for pickup', () => {
  it('reads the menu without a table’s code and says it is for pickup', async () => {
    const s = await pickupPage();
    expect(s.call).toHaveBeenCalledWith('online_order.public.menu', {});
    expect(words(s.inDoc('oo-menu-table')!)).toBe('Pickup');
  });

  it('a table’s page asks for no pickup details', async () => {
    const s = await setup();
    await addDish(s, 'p2');
    await click(s.inDoc('oo-order-view'));
    expect(s.inDoc('oo-pickup-name')).toBeNull();
  });

  it('sends the order with the name, the phone and the pickup time, and shows it pending', async () => {
    const s = await pickupPage();
    await fillAndSend(s);
    expect(s.call).toHaveBeenCalledWith('online_order.public.send', {
      lines: [{ product_id: 'p2', option_ids: [], quantity: 1, notes: '' }],
      pickup: { name: 'Ana García', phone: '600 111 222', time: '13:30' },
      shown_total: 120,
      attempt_key: expect.stringMatching(/^order-/),
    });
    expect(s.call).toHaveBeenCalledWith('online_order.public.orders', { ids: ['order-1'] });
    expect(s.inDoc('oo-sent-order-order-1')!.getAttribute('data-status')).toBe('pending');
  });

  it('says the reason under the field the server refused, and keeps the order to send again', async () => {
    const s = await pickupPage();
    const reason = 'That time has already passed: pick a later one.';
    s.answers['online_order.public.send'] = [
      new ApiError(409, 'online_order.pickup_past', reason, { 'pickup.time': reason }),
    ];
    await fillAndSend(s);
    expect((s.inDoc('oo-pickup-time') as Element & { errorText?: string }).errorText).toBe(reason);
    expect(s.inDoc('oo-order-line-1')).not.toBeNull();
  });

  it('speaks Spanish', async () => {
    const s = await pickupPage('es');
    expect(words(s.inDoc('oo-menu-table')!)).toBe('Para recoger');
  });
});

describe('TableMenu for pickup, turned off', () => {
  const OFF: PublicMenuOut = { ...PICKUP_MENU, ordering_open: false, pickup_off: true, groups: [], combos: [] };

  it('says the business is not taking pickup orders, under its name and nothing else', async () => {
    const s = await setupPickup(OFF);
    expect(words(s.inDoc('oo-menu-business')!)).toBe('Casa Pepe');
    expect(s.inDoc('oo-menu-pickup-off')!.textContent).toContain('This business is not taking pickup orders right now');
    expect(s.inDoc('oo-menu-empty')).toBeNull();
    expect(s.inDoc('oo-menu-group')).toBeNull();
  });

  it('turned off while ordering, the refused order says so instead of the menu', async () => {
    const s = await pickupPage();
    s.answers['online_order.public.send'] = [
      new ApiError(409, 'online_order.pickup_off', 'This business is not taking pickup orders right now.'),
    ];
    await fillAndSend(s);
    expect(s.inDoc('oo-menu-pickup-off')).not.toBeNull();
    expect(s.inDoc('oo-menu-group')).toBeNull();
  });

  it('speaks Spanish', async () => {
    const s = await setupPickup(OFF, 'es');
    expect(s.inDoc('oo-menu-pickup-off')!.textContent).toContain('Este negocio no acepta encargos para recoger ahora');
  });
});
