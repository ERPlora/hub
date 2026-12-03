import { describe, expect, it } from 'vitest';
import { defineComponent, h, ref } from 'vue';

import { mountInvoice } from '../__tests__/mount-invoice';
import QuoteHeadDates from './QuoteHeadDates.vue';

async function setup(extra: Record<string, unknown> = {}) {
  const date = ref('2026-11-23');
  const validUntil = ref('');
  const Host = defineComponent(() => () =>
    h('dl', [
      h(QuoteHeadDates, {
        today: '2026-11-23',
        date: date.value,
        'onUpdate:date': (now: string) => (date.value = now),
        validUntil: validUntil.value,
        'onUpdate:validUntil': (now: string) => (validUntil.value = now),
        ...extra,
      }),
    ]),
  );
  const m = await mountInvoice(Host);
  return { ...m, date, validUntil };
}

describe('QuoteHeadDates', () => {
  it('asks a quote’s date and its validity under its number', async () => {
    const s = await setup();
    expect(s.find('sheet-date').exists()).toBe(true);
    expect(s.find('sheet-valid-until').exists()).toBe(true);
    expect(s.wrapper.findAll('dt').map((term) => term.text())).toEqual(['Date', 'Valid until']);
  });

  it('reads its days as the paper prints them once it can no longer change', async () => {
    const s = await setup({ readonly: true, validUntil: '2026-12-23' });
    expect(s.find('sheet-date').text()).toBe('11/23/2026');
    expect(s.find('sheet-valid-until').text()).toBe('12/23/2026');
  });
});
