import { describe, expect, it } from 'vitest';

import { useOrderDraft } from '../composables/useOrderDraft';
import { flush, LOIN, mountSalesOrder, productRow } from '../__tests__/mount-sales-order';
import OrderBar from './OrderBar.vue';

async function setup(filled = true) {
  const draft = useOrderDraft('2026-12-10');
  if (filled) {
    draft.setBoxes(productRow(), 10);
    draft.setBoxes(LOIN, 2);
  }
  const m = await mountSalesOrder(OrderBar, { props: { draft }, locale: 'es' });
  await m.live().catch(() => undefined);
  await flush();
  return { ...m, draft };
}

describe('OrderBar (SALES_ORDER-F02)', () => {
  it('says how many lines, how many still to weigh and what they add up to without VAT, and opens the order', async () => {
    const s = await setup();
    expect(s.find('sales-order-bar-lines').text()).toBe('2 líneas · 1 sin pesar');
    expect(s.find('sales-order-bar-total').text().replace(/\s+/g, ' ')).toBe('≈ 240,60 € sin IVA, estimado');
    await s.find('sales-order-review').trigger('click');
    expect(s.wrapper.emitted('review')).toHaveLength(1);
  });

  it('cannot open an order without lines', async () => {
    const s = await setup(false);
    expect((s.find('sales-order-review').element as HTMLElement & { disabled?: boolean }).disabled).toBe(true);
  });
});
