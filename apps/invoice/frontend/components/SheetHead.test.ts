import { describe, expect, it } from 'vitest';
import { defineComponent, h, ref } from 'vue';

import { mountInvoice } from '../__tests__/mount-invoice';
import SheetHead from './SheetHead.vue';

async function setup(extra: Record<string, unknown> = {}) {
  const date = ref('2026-11-23');
  const validUntil = ref('');
  const Host = defineComponent(() => () =>
    h(SheetHead, {
      brand: 'ERPlora Cloud SL',
      number: 'PRE-2026-000042',
      today: '2026-11-23',
      date: date.value,
      'onUpdate:date': (now: string) => (date.value = now),
      validUntil: validUntil.value,
      'onUpdate:validUntil': (now: string) => (validUntil.value = now),
      ...extra,
    }),
  );
  const m = await mountInvoice(Host);
  return { ...m, date, validUntil };
}

describe('SheetHead', () => {
  it('heads the sheet with the business, «Quote», its number, its date and its validity', async () => {
    const s = await setup();
    expect(s.find('sheet-brand').text()).toBe('ERPlora Cloud SL');
    expect(s.find('sheet-heading').text()).toBe('Quote');
    expect(s.find('sheet-number').text()).toBe('PRE-2026-000042');
    expect(s.find('sheet-date').exists()).toBe(true);
    expect(s.find('sheet-valid-until').exists()).toBe(true);
  });

  it('a new quote has no number until it is saved', async () => {
    const s = await setup({ number: '' });
    expect(s.find('sheet-number').text()).toBe('—');
  });

  it('reads its days as the paper prints them once it can no longer change', async () => {
    const s = await setup({ readonly: true, validUntil: '2026-12-23' });
    expect(s.find('sheet-date').text()).toBe('11/23/2026');
    expect(s.find('sheet-valid-until').text()).toBe('12/23/2026');
  });
});
