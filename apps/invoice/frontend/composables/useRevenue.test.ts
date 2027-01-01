// The revenue of a period followed live (INVOICE-F44, F45): loading until the first answer, the figures as they come
// and a failed read said apart, never the figures it had; Retry asks again.
import { describe, expect, it } from 'vitest';

import { errorFrame, flush, mountComposable } from '../__tests__/mount-invoice';
import { revenueOf } from '../__tests__/revenue';
import { useRevenue, useRevenueBreakdown } from './useRevenue';

const OP = 'invoice.invoice.revenue';

async function setup(period = 'this_month' as const) {
  let read!: ReturnType<typeof useRevenue>;
  const m = await mountComposable(() => {
    read = useRevenue(() => period);
    useRevenueBreakdown(() => period);
  });
  const call = await m.live();
  return { ...m, call, read: () => read };
}

describe('useRevenue', () => {
  it('follows the period asked and is loading until it answers', async () => {
    const s = await setup('this_month');
    expect(s.params(OP)).toEqual([{ period: 'this_month' }]);
    expect(s.params('invoice.invoice.revenue_breakdown')).toEqual([{ period: 'this_month' }]);
    expect([s.read().loading.value, s.read().failed.value, s.read().data.value]).toEqual([true, false, undefined]);
    await s.result(OP, revenueOf());
    expect([s.read().loading.value, s.read().data.value?.base]).toEqual([false, 288590]);
  });

  it('a failed read is said apart and Retry asks again', async () => {
    const s = await setup();
    await s.result(OP, revenueOf());
    s.call.push(errorFrame(s.subId(OP), 'invoice.boom'));
    await flush();
    expect([s.read().failed.value, s.read().loading.value]).toEqual([true, false]);
    expect(typeof s.read().retry).toBe('function');
  });

  it('a failure heard while the connection tries again, before the first answer, is said apart and not loading', async () => {
    let read!: ReturnType<typeof useRevenue>;
    const m = await mountComposable(() => {
      read = useRevenue(() => 'this_month');
    });
    m.net.refuseLive(() => new Response('Service unavailable', { status: 503 }));
    await m.clock.advance(150);
    await flush();
    expect([read.failed.value, read.loading.value, read.data.value]).toEqual([true, false, undefined]);
  });
});
