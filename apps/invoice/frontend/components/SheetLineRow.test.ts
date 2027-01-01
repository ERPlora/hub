import { describe, expect, it } from 'vitest';
import { defineComponent, h, ref } from 'vue';

import { mountInvoice } from '../__tests__/mount-invoice';
import { plain } from '../lib/format';
import type { DraftLine } from './lines';
import SheetLineRow from './SheetLineRow.vue';

const EUR = { currency: 'EUR', decimals: 2 };
const ITEM: DraftLine = { uid: 7, kind: 'item', description: 'Analysis', quantity: '4', price: '45', taxRate: '21' };

async function setup(line: DraftLine, extra: Record<string, unknown> = {}, options: { locale?: 'en' | 'es' } = {}) {
  const shown = ref(line);
  const Host = defineComponent(() => () =>
    h(SheetLineRow, {
      line: shown.value,
      'onUpdate:line': (now: DraftLine) => (shown.value = now),
      base: 18000,
      money: EUR,
      readonly: false,
      name: 'Analysis',
      first: false,
      last: false,
      lifted: false,
      place: 0,
      ...extra,
    }),
  );
  const m = await mountInvoice(Host, options);
  return { ...m, shown };
}

describe('SheetLineRow', () => {
  it('writes an item’s description, quantity, price and rate where they print, with its amount', async () => {
    const s = await setup(ITEM);
    await s.find('sheet-row-7-price').setValue('50');
    await s.find('sheet-row-7-rate').setValue('10');
    expect(s.shown.value).toMatchObject({ price: '50', taxRate: '10' });
    expect(plain(s.find('sheet-row-7-amount').text())).toBe('€180.00');
    expect(s.find('sheet-row-7-handle').attributes('aria-label')).toBe('Move Analysis');
  });

  it('a section and a note are their text alone, across the table', async () => {
    const s = await setup({ ...ITEM, kind: 'note', description: 'Ask for access', quantity: '', price: '', taxRate: '' });
    expect(s.find('sheet-row-7-description').attributes('aria-label')).toBe('Note');
    expect(s.find('sheet-row-7-qty').exists()).toBe(false);
    expect(s.find('sheet-row-7-amount').exists()).toBe(false);
  });

  it('reads as the paper prints it, the price in the business money', async () => {
    const s = await setup(ITEM, { readonly: true });
    expect(s.find('sheet-row-7-price').exists()).toBe(false);
    expect(plain(s.find('sheet-row-7').text())).toBe('Analysis4€45.0021%€180.00');
  });

  it('reads the rate typed with a comma with the sign where Spanish puts it', async () => {
    const s = await setup({ ...ITEM, taxRate: '10,5' }, { readonly: true }, { locale: 'es' });
    expect(plain(s.find('sheet-row-7').text())).toContain('10,5 %');
  });

  it('reads a price written with its thousands grouped (hub#4234)', async () => {
    const s = await setup({ ...ITEM, price: '1.234,50' }, { readonly: true });
    expect(plain(s.find('sheet-row-7').text())).toContain('€1,234.50');
  });
});
