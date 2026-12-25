import { describe, expect, it } from 'vitest';
import { defineComponent, h, provide, ref } from 'vue';

import { business, mountOnlineBooking, POLISH } from '../__tests__/mount-online-booking';
import { PUBLIC_DOOR, type PublicDoor } from '../lib/door';
import type { ServicePrice, ServiceTerms } from '../operations';
import { useServiceTerms } from './useServiceTerms';

const CUT: ServiceTerms = { price: 6500, pricing_type: 'from', duration_minutes: 30 };

async function written(terms: ServicePrice & Partial<ServiceTerms>, door?: PublicDoor): Promise<string> {
  const Terms = defineComponent({
    setup() {
      const words = useServiceTerms();
      return () => h('p', words(terms));
    },
  });
  const Page = {
    setup() {
      if (door) provide(PUBLIC_DOOR, door);
      return () => h(Terms);
    },
  };
  const s = await mountOnlineBooking(Page, { locale: 'es' });
  if (!door) {
    await s.live();
    await s.result('base.business.get', business());
  }
  return s.wrapper.text().replace(/\u00a0/g, ' ');
}

describe('useServiceTerms', () => {
  it('writes the price as it is priced, then the length', async () => {
    expect(await written(CUT)).toBe('Desde 65,00 € · 30 min');
  });

  it('leaves out what the business hides', async () => {
    expect(await written({ ...CUT, price: null, pricing_type: null })).toBe('30 min');
    expect(await written({ price: 6500, pricing_type: 'fixed' })).toBe('65,00 €');
    expect(await written({ price: null, pricing_type: null, duration_minutes: null })).toBe('');
  });

  it('on the public page, writes it in the money the page carries', async () => {
    const door = { money: ref({ currency: POLISH.currency, decimals: 2 }) } as unknown as PublicDoor;
    expect(await written(CUT, door)).toBe('Desde 65,00 zł · 30 min');
  });
});
