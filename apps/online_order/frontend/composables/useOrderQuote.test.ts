// `useOrderQuote(api, asked)` (ONLINE_ORDER-F04, F09, F14): what the order comes to when the business's prices do not
// carry the VAT, which the till adds once on each rate's lines. The server values the order a moment after it last
// changes; until it answers nothing is guessed, an older answer never overwrites a newer one, and one it could not give is
// said as failed. While the prices carry the VAT nothing is asked: the page adds up what it shows. Told that a price
// changed, it asks again though the order did not change.
import { ApiError, type ApiClient } from '@erplora/ui/sdk';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, ref } from 'vue';

import type { BasketLine } from '../lib/basket';
import { QUOTE_DELAY_MS, useOrderQuote } from './useOrderQuote';

const PEN: BasketLine = {
  key: 1,
  kind: 'dish',
  ref: 'pen',
  name: 'Pen',
  price: 1513,
  picks: [],
  quantity: 2,
  notes: '',
  unit: 'ud',
  ratio: [1, 1],
};

function host(call: ReturnType<typeof vi.fn>, active = true, code?: string) {
  const lines = ref<BasketLine[]>([PEN]);
  const postalCode = ref<string | undefined>(undefined);
  const on = ref(active);
  let quote!: ReturnType<typeof useOrderQuote>;
  mount(
    defineComponent({
      setup() {
        quote = useOrderQuote({ call } as unknown as ApiClient, { where: code ? { code } : {}, lines, postalCode, active: on });
        return () => h('div');
      },
    }),
  );
  return { figures: quote.figures, again: quote.again, lines, postalCode, on };
}

async function waited(): Promise<void> {
  vi.advanceTimersByTime(QUOTE_DELAY_MS);
  await vi.waitFor(() => Promise.resolve());
  await Promise.resolve();
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('useOrderQuote', () => {
  it('asks the server what the order comes to, by its lines, and says nothing until it answers', async () => {
    const call = vi.fn(async () => ({ dishes: 3025, lines: [3025], delivery_fee: 0, total: 3025 }));
    const s = host(call, true, 'table-code');
    expect(s.figures.value).toEqual({ dishes: null, lines: null, delivery_fee: null, total: null, failed: false });
    await waited();
    expect(call).toHaveBeenCalledWith('online_order.public.quote', {
      code: 'table-code',
      lines: [{ product_id: 'pen', option_ids: [], quantity: 2, notes: '' }],
    });
    expect(s.figures.value).toEqual({ dishes: 3025, lines: [3025], delivery_fee: 0, total: 3025, failed: false });
  });

  it('asks again a moment after the order or its postal code changes, once', async () => {
    const call = vi.fn(async () => ({ dishes: 1513, lines: [1513], delivery_fee: 275, total: 1788 }));
    const s = host(call);
    await waited();
    s.lines.value = [{ ...PEN, quantity: 1 }];
    s.postalCode.value = '28001';
    expect(s.figures.value?.total).toBeNull();
    await waited();
    expect(call).toHaveBeenCalledTimes(2);
    expect(call).toHaveBeenLastCalledWith('online_order.public.quote', {
      lines: [{ product_id: 'pen', option_ids: [], quantity: 1, notes: '' }],
      postal_code: '28001',
    });
    expect(s.figures.value).toEqual({ dishes: 1513, lines: [1513], delivery_fee: 275, total: 1788, failed: false });
  });

  it('never lets an older answer overwrite a newer one', async () => {
    let answerFirst!: (value: unknown) => void;
    const call = vi
      .fn()
      .mockImplementationOnce(() => new Promise((resolve) => (answerFirst = resolve)))
      .mockImplementationOnce(async () => ({ dishes: 1513, lines: [1513], delivery_fee: 0, total: 1513 }));
    const s = host(call);
    await waited();
    s.lines.value = [{ ...PEN, quantity: 1 }];
    await waited();
    answerFirst({ dishes: 3025, lines: [3025], delivery_fee: 0, total: 3025 });
    await Promise.resolve();
    expect(s.figures.value).toEqual({ dishes: 1513, lines: [1513], delivery_fee: 0, total: 1513, failed: false });
  });

  it('says it could not work the total out when the server does not answer it', async () => {
    const call = vi.fn(async () => {
      throw new ApiError(0, 'network', 'offline');
    });
    const s = host(call);
    await waited();
    expect(s.figures.value).toEqual({ dishes: null, lines: null, delivery_fee: null, total: null, failed: true });
  });

  it('asks nothing for an empty order, nor while the prices carry the VAT', async () => {
    const call = vi.fn(async () => ({ dishes: 0, lines: [], delivery_fee: 0, total: 0 }));
    const s = host(call, false);
    await waited();
    expect(s.figures.value).toBeNull();
    s.on.value = true;
    s.lines.value = [];
    await waited();
    expect(call).not.toHaveBeenCalled();
    expect(s.figures.value).toEqual({ dishes: 0, lines: [], delivery_fee: 0, total: 0, failed: false });
  });

  it('asks again when told a price changed, though the order did not', async () => {
    const call = vi
      .fn()
      .mockResolvedValueOnce({ dishes: 3025, lines: [3025], delivery_fee: 0, total: 3025 })
      .mockResolvedValueOnce({ dishes: 3300, lines: [3300], delivery_fee: 0, total: 3300 });
    const s = host(call);
    await waited();
    s.again();
    expect(s.figures.value?.total).toBeNull();
    await waited();
    expect(call).toHaveBeenCalledTimes(2);
    expect(s.figures.value).toEqual({ dishes: 3300, lines: [3300], delivery_fee: 0, total: 3300, failed: false });
  });
});
