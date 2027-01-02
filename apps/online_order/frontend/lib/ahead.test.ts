import { describe, expect, it } from 'vitest';

import type { MenuZoneOut, PublicMenuOut } from '../../../../frontend/generated/operation-types/online_order';
import { type AheadDetails, aheadBlock, aheadWays, NO_DETAILS, turnedOffBy, zoneFor } from './ahead';

const CENTRE: MenuZoneOut = { postal_codes: ['28001', '28002'], min_order: 1500, delivery_fee: 250 };
const LONDON: MenuZoneOut = { postal_codes: ['SW1A1AA'], min_order: 0, delivery_fee: 0 };
const MENU: PublicMenuOut = {
  business_name: 'Casa Pepe',
  table_number: null,
  zone_name: null,
  ordering_open: true,
  pickup_off: false,
  delivery_off: false,
  delivery_zones: [CENTRE],
  groups: [],
  combos: [],
  quoted_total: false,
};

describe('aheadWays', () => {
  it('offers pickup and delivery while both are on', () => {
    expect(aheadWays(MENU, [])).toEqual(['pickup', 'delivery']);
  });

  it('offers only what is on', () => {
    expect(aheadWays({ ...MENU, pickup_off: true }, [])).toEqual(['delivery']);
    expect(aheadWays({ ...MENU, delivery_off: true, delivery_zones: [] }, [])).toEqual(['pickup']);
  });

  it('offers no delivery without a zone to deliver to', () => {
    expect(aheadWays({ ...MENU, delivery_zones: [] }, [])).toEqual(['pickup']);
  });

  it('leaves out what was turned off while ordering', () => {
    expect(aheadWays(MENU, ['delivery'])).toEqual(['pickup']);
    expect(aheadWays(MENU, ['pickup', 'delivery'])).toEqual([]);
  });
});

describe('zoneFor', () => {
  it('finds the zone of a postal code as the customer types it, without spaces and in capitals', () => {
    expect(zoneFor([CENTRE, LONDON], ' 28002 ')).toBe(CENTRE);
    expect(zoneFor([CENTRE, LONDON], 'sw1a 1aa')).toBe(LONDON);
  });

  it('finds none for a postal code no zone delivers to, or none written', () => {
    expect(zoneFor([CENTRE], '08001')).toBeUndefined();
    expect(zoneFor([CENTRE], '')).toBeUndefined();
  });
});

describe('aheadBlock', () => {
  const details: AheadDetails = {
    way: 'delivery',
    name: 'Ana García',
    phone: '600 111 222',
    time: '13:30',
    address: 'Calle Mayor 3, 2.º B',
    postal_code: '28001',
  };

  it('sends who orders, where it goes and when, for delivery', () => {
    expect(aheadBlock(details)).toEqual({
      delivery: { name: 'Ana García', phone: '600 111 222', time: '13:30', address: 'Calle Mayor 3, 2.º B', postal_code: '28001' },
    });
  });

  it('sends who orders and when, without an address, for pickup', () => {
    expect(aheadBlock({ ...details, way: 'pickup' })).toEqual({
      pickup: { name: 'Ana García', phone: '600 111 222', time: '13:30' },
    });
  });

  it('starts empty, for pickup', () => {
    expect(NO_DETAILS).toEqual({ way: 'pickup', name: '', phone: '', time: '', address: '', postal_code: '' });
  });
});

describe('turnedOffBy', () => {
  it('says which way a refusal turned off', () => {
    expect(turnedOffBy('online_order.pickup_off')).toBe('pickup');
    expect(turnedOffBy('online_order.delivery_off')).toBe('delivery');
    expect(turnedOffBy('online_order.closed')).toBeNull();
  });
});
