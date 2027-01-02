// The page to order ahead for delivery (ONLINE_ORDER-F14): the page without a table's code when the business delivers.
// Above the menu it says what it offers; in the order the customer picks delivery when pickup is offered too and gives
// their name, phone, address, postal code and delivery time. The server's reason for a field shows under that field and
// the order stays to be sent again. Delivery turned off while ordering takes the choice away and leaves pickup, or,
// with nothing else offered, says so instead of the menu.
import { ApiError } from '@erplora/ui/sdk';
import { beforeEach, describe, expect, it } from 'vitest';

import { pick } from '../../../../base/frontend/__tests__/date-time-fields';
import { addDish, type MenuPage, MENU, setupPickup } from '../__tests__/menu-page';
import { click, ionValue, settle } from '../__tests__/mount-online-order';
import { words } from '../__tests__/table-page';
import type { MenuZoneOut, PublicMenuOut } from '../../../../frontend/generated/operation-types/online_order';

const CENTRE: MenuZoneOut = { postal_codes: ['28001'], min_order: 0, delivery_fee: 250 };
const BOTH: PublicMenuOut = { ...MENU, table_number: null, zone_name: null, delivery_zones: [CENTRE] };
const DELIVERY_ONLY: PublicMenuOut = { ...BOTH, pickup_off: true };
const DELIVERY_OFF = new ApiError(409, 'online_order.delivery_off', 'This business is not taking delivery orders right now.');

beforeEach(() => sessionStorage.clear());

async function openTheOrder(s: MenuPage) {
  await addDish(s, 'p2');
  await click(s.inDoc('oo-order-view'));
}

async function fillAndSend(s: MenuPage, postalCode = '28001') {
  await ionValue(s.inDoc('oo-pickup-name'), 'Ana García', 'ionInput');
  await ionValue(s.inDoc('oo-pickup-phone'), '600 111 222', 'ionInput');
  await ionValue(s.inDoc('oo-delivery-address'), 'Calle Mayor 3, 2.º B', 'ionInput');
  await ionValue(s.inDoc('oo-delivery-postal-code'), postalCode, 'ionInput');
  await pick(s.inDoc('oo-pickup-time')!, '21:30');
  await click(s.inDoc('oo-order-sheet-submit'));
  await settle();
}

describe('TableMenu for delivery', () => {
  it('says above the menu what the business offers', async () => {
    expect(words((await setupPickup(BOTH)).inDoc('oo-menu-table')!)).toBe('Pickup or delivery');
    expect(words((await setupPickup(DELIVERY_ONLY)).inDoc('oo-menu-table')!)).toBe('Delivery');
  });

  it('shows the menu to a business that only delivers, and asks where without a choice', async () => {
    const s = await setupPickup(DELIVERY_ONLY);
    expect(s.inDoc('oo-menu-pickup-off')).toBeNull();
    await openTheOrder(s);
    expect(s.inDoc('oo-ahead-way-delivery')).toBeNull();
    expect(s.inDoc('oo-delivery-address')).not.toBeNull();
  });

  it('sends the order for delivery with who, where and when, and the zone’s charge in the total', async () => {
    const s = await setupPickup(BOTH);
    await openTheOrder(s);
    expect(s.inDoc('oo-delivery-address')).toBeNull();
    await click(s.inDoc('oo-ahead-way-delivery'));
    await ionValue(s.inDoc('oo-delivery-postal-code'), '28001', 'ionInput');
    expect(words(s.inDoc('oo-order-delivery')!)).toBe('Delivery · €2.50');
    expect(s.inDoc('oo-order-total')!.textContent).toContain('€3.70');
    await fillAndSend(s);
    expect(s.call).toHaveBeenCalledWith('online_order.public.send', {
      lines: [{ product_id: 'p2', option_ids: [], quantity: 1, notes: '' }],
      delivery: {
        name: 'Ana García',
        phone: '600 111 222',
        time: '21:30',
        address: 'Calle Mayor 3, 2.º B',
        postal_code: '28001',
      },
      shown_total: 370,
      attempt_key: expect.stringMatching(/^order-/),
    });
  });

  it('says a postal code nobody delivers to under its field, and keeps the order to send again', async () => {
    const s = await setupPickup(DELIVERY_ONLY);
    const reason = 'We do not deliver to that postal code.';
    s.answers['online_order.public.send'] = [
      new ApiError(409, 'online_order.no_delivery_zone', reason, { 'delivery.postal_code': reason }),
    ];
    await openTheOrder(s);
    await fillAndSend(s, '08001');
    expect((s.inDoc('oo-delivery-postal-code') as Element & { errorText?: string }).errorText).toBe(reason);
    expect(s.inDoc('oo-order-line-1')).not.toBeNull();
  });

  it('says why the server refused an order below its zone’s minimum, and keeps it', async () => {
    const s = await setupPickup(DELIVERY_ONLY);
    const reason = 'The minimum delivery order in your area is €15.00: add something else.';
    s.answers['online_order.public.send'] = [new ApiError(409, 'online_order.below_minimum', reason)];
    await openTheOrder(s);
    await fillAndSend(s);
    expect(words(s.inDoc('oo-order-sheet-error')!)).toContain(reason);
    expect(s.inDoc('oo-order-line-1')).not.toBeNull();
  });

  it('turned off while ordering, takes delivery away and keeps the order to pick up', async () => {
    const s = await setupPickup(BOTH);
    s.answers['online_order.public.send'] = [DELIVERY_OFF];
    await openTheOrder(s);
    await click(s.inDoc('oo-ahead-way-delivery'));
    await fillAndSend(s);
    expect(words(s.inDoc('oo-order-sheet-error')!)).toContain('This business is not taking delivery orders right now.');
    expect(s.inDoc('oo-ahead-way-delivery')).toBeNull();
    expect(s.inDoc('oo-delivery-address')).toBeNull();
    expect(s.inDoc('oo-order-line-1')).not.toBeNull();
    expect(words(s.inDoc('oo-menu-table')!)).toBe('Pickup');
  });

  it('pickup turned off while ordering leaves delivery', async () => {
    const s = await setupPickup(BOTH);
    s.answers['online_order.public.send'] = [
      new ApiError(409, 'online_order.pickup_off', 'This business is not taking pickup orders right now.'),
    ];
    await openTheOrder(s);
    await ionValue(s.inDoc('oo-pickup-name'), 'Ana García', 'ionInput');
    await click(s.inDoc('oo-order-sheet-submit'));
    await settle();
    expect(s.inDoc('oo-menu-pickup-off')).toBeNull();
    expect(s.inDoc('oo-ahead-way-pickup')).toBeNull();
    expect(s.inDoc('oo-delivery-address')).not.toBeNull();
    expect(words(s.inDoc('oo-menu-table')!)).toBe('Delivery');
  });

  it('turned off while ordering on a page that only delivers, says so instead of the menu', async () => {
    const s = await setupPickup(DELIVERY_ONLY);
    s.answers['online_order.public.send'] = [DELIVERY_OFF];
    await openTheOrder(s);
    await fillAndSend(s);
    expect(s.inDoc('oo-menu-pickup-off')!.textContent).toContain('This business is not taking delivery orders right now');
    expect(words(s.inDoc('oo-menu-table')!)).toBe('Delivery');
    expect(s.inDoc('oo-menu-group')).toBeNull();
  });

  it('speaks Spanish', async () => {
    expect(words((await setupPickup(BOTH, 'es')).inDoc('oo-menu-table')!)).toBe('Para recoger o a domicilio');
    const s = await setupPickup(DELIVERY_ONLY, 'es');
    expect(words(s.inDoc('oo-menu-table')!)).toBe('A domicilio');
    s.answers['online_order.public.send'] = [DELIVERY_OFF];
    await openTheOrder(s);
    await fillAndSend(s);
    expect(s.inDoc('oo-menu-pickup-off')!.textContent).toContain('Este negocio no acepta encargos a domicilio ahora');
  });
});
