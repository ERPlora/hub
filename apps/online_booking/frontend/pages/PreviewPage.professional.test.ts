// The price and the length the booking page tells are those of the professional chosen: each keeps their own.
import { describe, expect, it } from 'vitest';

import type { PageOut, PublicServiceOut } from '../../../../frontend/generated/operation-types/online_booking';
import { business, ionChecked, ionValue, mountOnlineBooking, page, settle } from '../__tests__/mount-online-booking';
import PreviewPage from './PreviewPage.vue';

const PAGE = { title: 'Salón Lucía', allow_staff_selection: true, require_email: false } as PageOut;
const ANA = { id: 'm1', name: 'Ana López', price: 2000, pricing_type: 'fixed', duration_minutes: 30 } as const;
const LEO = { id: 'm2', name: 'Leo Gil', price: 8000, pricing_type: 'fixed', duration_minutes: 60 } as const;
const service = (id: string, over: Partial<PublicServiceOut>): PublicServiceOut => ({
  id,
  name: id,
  description: '',
  category: '',
  price: 2000,
  pricing_type: 'from',
  duration_minutes: 30,
  professionals: [ANA, LEO],
  ...over,
});
const SERVICES = [service('cut', {}), service('shave', { price: 1500, pricing_type: 'fixed', professionals: [{ ...ANA, price: 1500 }] })];

async function setup(locale: 'en' | 'es') {
  const m = await mountOnlineBooking(PreviewPage, {
    path: '/online_booking/preview',
    locale,
    answers: { '/api/online_booking/public/page': [200, PAGE], '/api/online_booking/public/services': [200, page(SERVICES, 2, 100)] },
  });
  await settle();
  await m.live();
  await m.result('base.business.get', business());
  const words = (id: string) => m.inDoc(`ob-preview-service-${id}`)?.querySelector('small')?.textContent?.replace(/\u00a0/g, ' ');
  const choose = (id: string) => ionValue(m.inDoc('ob-preview-staff'), id, 'ionChange');
  await ionChecked(m.inDoc('ob-preview-service-cut'), true);
  return { words, choose };
}

describe('PreviewPage with professionals who charge their own price', () => {
  it('tells what the service costs and lasts with the one chosen, and «From…» again with no preference', async () => {
    const s = await setup('es');
    expect(s.words('cut')).toBe('Desde 20,00 € · 30 min');
    await s.choose(LEO.id);
    expect(s.words('cut')).toBe('80,00 € · 60 min');
    await s.choose(ANA.id);
    expect(s.words('cut')).toBe('20,00 € · 30 min');
    await s.choose('');
    expect(s.words('cut')).toBe('Desde 20,00 € · 30 min');
  });

  it('a service the one chosen does not do keeps its own price', async () => {
    const s = await setup('en');
    await s.choose(LEO.id);
    expect([s.words('cut'), s.words('shave')]).toEqual(['€80.00 · 60 min', '€15.00 · 30 min']);
  });
});
