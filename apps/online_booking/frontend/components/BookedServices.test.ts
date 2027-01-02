import { describe, expect, it } from 'vitest';

import { business, mountOnlineBooking } from '../__tests__/mount-online-booking';
import type { BookedServiceOut } from '../../../../frontend/generated/operation-types/online_booking';
import BookedServices from './BookedServices.vue';

async function told(services: BookedServiceOut[], locale: 'en' | 'es' = 'en') {
  const s = await mountOnlineBooking(BookedServices, { props: { services }, locale });
  await s.live();
  await s.result('base.business.get', business());
  return s.wrapper.findAll('p').map((line) => line.text().replace(/\u00a0/g, ' '));
}

describe('BookedServices', () => {
  it('names each service with the price it was booked at', async () => {
    const services: BookedServiceOut[] = [
      { name: 'Haircut', price: 8000, pricing_type: 'fixed' },
      { name: 'Colour', price: 6500, pricing_type: 'from' },
      { name: 'Advice', price: 0, pricing_type: 'free' },
    ];
    expect(await told(services)).toEqual(['Haircut · €80.00', 'Colour · From €65.00', 'Advice · Free']);
    expect(await told(services, 'es')).toEqual(['Haircut · 80,00 €', 'Colour · Desde 65,00 €', 'Advice · Gratis']);
  });

  it('only names them when the business hides its prices', async () => {
    expect(await told([{ name: 'Haircut', price: null, pricing_type: null }])).toEqual(['Haircut']);
  });
});
