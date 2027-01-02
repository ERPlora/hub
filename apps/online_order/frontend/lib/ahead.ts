import type { DeliveryIn, MenuZoneOut, PickupIn, PublicMenuOut } from '../../../../frontend/generated/operation-types/online_order';

/** How an order ahead reaches the customer. */
export type Way = 'pickup' | 'delivery';

/** Who orders ahead, how and when; the address and its postal code only count for delivery. */
export interface AheadDetails extends DeliveryIn {
  way: Way;
}

export const NO_DETAILS: AheadDetails = { way: 'pickup', name: '', phone: '', time: '', address: '', postal_code: '' };

/** What the page without a table's code offers now, less what was turned off while ordering. The server reports
 *  delivery on while it has zones, but a page without a zone to deliver to offers none. */
export function aheadWays(menu: PublicMenuOut, turnedOff: readonly Way[]): Way[] {
  const offered: Way[] = [];
  if (!menu.pickup_off) offered.push('pickup');
  if (!menu.delivery_off && menu.delivery_zones.length) offered.push('delivery');
  return offered.filter((way) => !turnedOff.includes(way));
}

/** The zone that delivers to `postalCode`, compared as the zones keep their codes: without spaces and in capitals. */
export function zoneFor(zones: readonly MenuZoneOut[], postalCode: string): MenuZoneOut | undefined {
  const kept = postalCode.replace(/\s+/g, '').toUpperCase();
  return zones.find((zone) => zone.postal_codes.includes(kept));
}

export function aheadBlock(details: AheadDetails): { pickup: PickupIn } | { delivery: DeliveryIn } {
  const { way, name, phone, time, address, postal_code } = details;
  return way === 'delivery' ? { delivery: { name, phone, time, address, postal_code } } : { pickup: { name, phone, time } };
}

/** The way a refused send says the business turned off while the customer was ordering. */
export function turnedOffBy(code: string): Way | null {
  if (code === 'online_order.pickup_off') return 'pickup';
  if (code === 'online_order.delivery_off') return 'delivery';
  return null;
}
