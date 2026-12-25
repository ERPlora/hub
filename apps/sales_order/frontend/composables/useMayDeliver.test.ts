import { describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';

import { mountSalesOrder, REP, TAKER, VIEWER } from '../__tests__/mount-sales-order';
import { useMayDeliver } from './useMayDeliver';

const Probe = defineComponent({
  setup() {
    const may = useMayDeliver();
    return () => h('i', { 'data-testid': 'may' }, String(may.value));
  },
});

describe('useMayDeliver (SALES_ORDER-F06)', () => {
  it.each([
    ['takes orders and issues invoices', REP, 'true'],
    ['takes orders and issues no invoices', TAKER, 'false'],
    ['only sees the orders', VIEWER, 'false'],
  ])('says whether whoever %s may deliver and invoice', async (_who, session, may) => {
    const m = await mountSalesOrder(Probe, { session });
    expect(m.find('may').text()).toBe(may);
  });
});
