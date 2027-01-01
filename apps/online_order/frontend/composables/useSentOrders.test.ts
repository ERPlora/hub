// `useSentOrders(api, code)` (ONLINE_ORDER-F06): the orders a customer's phone sent from its table's page. Their ids are
// kept in the tab's session storage by the table's code, so reloading the page keeps them; they are read through the
// public door with the code, again every few seconds while one is pending and when the tab comes back, and no more once
// all are decided. A code that no longer opens the table's page stops showing them; a read that does not get through
// keeps what is painted and says it is reconnecting.
import { ApiError, type ApiClient } from '@erplora/ui/sdk';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';

import type { BasketLine } from '../lib/basket';
import type { PublicOrderOut } from '../../../../frontend/generated/operation-types/online_order';
import { REREAD_MS } from './rereadWhile';
import { MAX_SENT, useSentOrders } from './useSentOrders';

const CODE = 'c'.repeat(22);
const KEY = `online_order.sent.${CODE}`;
const NOT_ACTIVE = new ApiError(404, 'online_order.qr_not_active', 'This QR is no longer active; ask the staff for help.');

function order(id: string, status: PublicOrderOut['status'] = 'pending'): PublicOrderOut {
  return {
    id,
    status,
    lines: [{ name: 'Cola', quantity: '1.000', unit: 'ud', picks: [], notes: '' }],
    total: 250,
    created_at: '2026-12-02T13:05:00Z',
    channel: 'dine_in',
    time: null,
  };
}

type Answer = PublicOrderOut[] | Error | 'hang';

function host(answers: Answer[]) {
  const call = vi.fn<(op: string, input: { code: string; ids: string[] }) => Promise<{ orders: PublicOrderOut[] }>>(async () => {
    const answer = answers.length > 1 ? answers.shift()! : answers[0];
    if (answer === 'hang') return new Promise<never>(() => {});
    if (answer instanceof Error) throw answer;
    return { orders: answer };
  });
  return { ...mountSent(call), call };
}

/** `useSentOrders` of `CODE` in a component of its own, calling the server through `call`. */
function mountSent(call: unknown) {
  let sent!: ReturnType<typeof useSentOrders>;
  const wrapper = mount(
    defineComponent({
      setup() {
        sent = useSentOrders({ call } as unknown as ApiClient, CODE);
        return () => h('div');
      },
    }),
  );
  return { sent, wrapper };
}

const flush = () => vi.advanceTimersByTimeAsync(0);
const asked = (call: ReturnType<typeof host>['call']) => call.mock.calls.map(([op, input]) => [op, input.ids]);

beforeEach(() => {
  vi.useFakeTimers();
  sessionStorage.clear();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('useSentOrders', () => {
  it('reads nothing until the phone sends an order, then reads it with the table’s code', async () => {
    const { sent, call } = host([[order('o1')]]);
    await flush();
    expect(call).not.toHaveBeenCalled();
    sent.track({ id: 'o1', status: 'pending', total: 250 });
    await flush();
    expect(call).toHaveBeenCalledWith('online_order.public.orders', { code: CODE, ids: ['o1'] });
    expect(sent.orders.value.map((one) => one.id)).toEqual(['o1']);
  });

  it('keeps the ids by the table’s code, and reads them again when the page opens', async () => {
    sessionStorage.setItem(KEY, JSON.stringify(['o1', 'o2']));
    const { sent, call } = host([[order('o2', 'accepted'), order('o1', 'rejected')]]);
    await flush();
    expect(asked(call)).toEqual([['online_order.public.orders', ['o1', 'o2']]]);
    expect(sent.orders.value.map((one) => one.status)).toEqual(['accepted', 'rejected']);
    sent.track({ id: 'o3', status: 'accepted', total: 250 });
    expect(JSON.parse(sessionStorage.getItem(KEY)!)).toEqual(['o1', 'o2', 'o3']);
  });

  it('reads again every few seconds while one is pending, and stops once all are decided', async () => {
    const { sent, call } = host([[order('o1')], [order('o1')], [order('o1', 'accepted')]]);
    sent.track({ id: 'o1', status: 'pending', total: 250 });
    await flush();
    await vi.advanceTimersByTimeAsync(REREAD_MS);
    expect(call).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(REREAD_MS);
    expect(sent.orders.value[0].status).toBe('accepted');
    await vi.advanceTimersByTimeAsync(REREAD_MS * 3);
    expect(call).toHaveBeenCalledTimes(3);
  });

  it('reads again as soon as the tab comes back while one is pending', async () => {
    const { sent, call } = host([[order('o1')], [order('o1', 'rejected')]]);
    sent.track({ id: 'o1', status: 'pending', total: 250 });
    await flush();
    document.dispatchEvent(new Event('visibilitychange'));
    await flush();
    expect(call).toHaveBeenCalledTimes(2);
    expect(sent.orders.value[0].status).toBe('rejected');
  });

  it('reads the order just sent after a read still on its way, not ten seconds later', async () => {
    let answer!: (value: { orders: PublicOrderOut[] }) => void;
    const { sent, call } = host([[order('o1')]]);
    call.mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)));
    sent.track({ id: 'o1', status: 'pending', total: 250 });
    sent.track({ id: 'o2', status: 'pending', total: 250 });
    answer({ orders: [order('o1')] });
    await flush();
    expect(asked(call)).toEqual([
      ['online_order.public.orders', ['o1']],
      ['online_order.public.orders', ['o1', 'o2']],
    ]);
  });

  it('stops showing them, and forgets them, once the QR is no longer active', async () => {
    const { sent, call } = host([[order('o1')], NOT_ACTIVE]);
    sent.track({ id: 'o1', status: 'pending', total: 250 });
    await flush();
    await vi.advanceTimersByTimeAsync(REREAD_MS);
    expect(sent.notActive.value).toBe(true);
    expect(sent.orders.value).toEqual([]);
    expect(sessionStorage.getItem(KEY)).toBeNull();
    await vi.advanceTimersByTimeAsync(REREAD_MS * 3);
    expect(call).toHaveBeenCalledTimes(2);
  });

  it('keeps what is painted and says it is reconnecting while a read does not get through, until one does', async () => {
    const { sent, call } = host([[order('o1')], new TypeError('Failed to fetch'), [order('o1', 'accepted')]]);
    sent.track({ id: 'o1', status: 'pending', total: 250 });
    await flush();
    await vi.advanceTimersByTimeAsync(REREAD_MS);
    expect(sent.reconnecting.value).toBe(true);
    expect(sent.orders.value.map((one) => one.status)).toEqual(['pending']);
    await vi.advanceTimersByTimeAsync(REREAD_MS);
    expect(sent.reconnecting.value).toBe(false);
    expect(sent.orders.value.map((one) => one.status)).toEqual(['accepted']);
    expect(call).toHaveBeenCalledTimes(3);
  });

  it('asks about the newest orders it sent, at most as many as one read takes', async () => {
    sessionStorage.setItem(KEY, JSON.stringify(Array.from({ length: MAX_SENT }, (_, index) => `o${index}`)));
    const { sent, call } = host([[]]);
    await flush();
    sent.track({ id: 'last', status: 'pending', total: 250 });
    await flush();
    const ids = call.mock.calls.at(-1)![1].ids;
    expect(ids).toHaveLength(MAX_SENT);
    expect(ids.at(0)).toBe('o1');
    expect(ids.at(-1)).toBe('last');
  });

  it('stops reading when the page closes', async () => {
    const { sent, call, wrapper } = host([[order('o1')]]);
    sent.track({ id: 'o1', status: 'pending', total: 250 });
    await flush();
    wrapper.unmount();
    await vi.advanceTimersByTimeAsync(REREAD_MS * 3);
    document.dispatchEvent(new Event('visibilitychange'));
    await flush();
    expect(call).toHaveBeenCalledTimes(1);
  });
});

describe('useSentOrders, cancelling an order of the table (ONLINE_ORDER-F19)', () => {
  const COLA: BasketLine = { key: 1, kind: 'dish', ref: 'cola', name: 'Cola', price: 250, picks: [], quantity: 1, notes: '', unit: 'ud', ratio: [1, 1] };
  const DECIDED = new ApiError(409, 'online_order.order_decided', 'This order has already been decided.');

  function cancelHost(cancelled: Error | null, reads: PublicOrderOut[][]) {
    const call = vi.fn<(op: string, input: object) => Promise<unknown>>(async (op) => {
      if (op === 'online_order.public.cancel') {
        if (cancelled) throw cancelled;
        return { id: 'o1', status: 'cancelled' };
      }
      return { orders: reads.length > 1 ? reads.shift()! : reads[0] };
    });
    return { sent: mountSent(call).sent, call };
  }

  it('cancels it with the table’s code, reads the orders again and gives back what its basket had', async () => {
    const { sent, call } = cancelHost(null, [[order('o1')], [order('o1', 'cancelled')]]);
    sent.track({ id: 'o1', status: 'pending', total: 250 }, [COLA]);
    await flush();
    const back = await sent.cancel('o1');
    await flush();
    expect(call).toHaveBeenCalledWith('online_order.public.cancel', { code: CODE, id: 'o1' });
    expect(back.map((line) => [line.name, line.quantity])).toEqual([['Cola', 1]]);
    expect(sent.orders.value.map((one) => one.status)).toEqual(['cancelled']);
    expect(await sent.cancel('o1')).toEqual([]);
  });

  it('reads the orders again when the staff decided it first, so its real status shows, and says why', async () => {
    const { sent, call } = cancelHost(DECIDED, [[order('o1')], [order('o1', 'accepted')]]);
    sent.track({ id: 'o1', status: 'pending', total: 250 }, []);
    await flush();
    await expect(sent.cancel('o1')).rejects.toBe(DECIDED);
    await flush();
    expect(call.mock.calls.filter(([op]) => op === 'online_order.public.orders')).toHaveLength(2);
    expect(sent.orders.value.map((one) => one.status)).toEqual(['accepted']);
  });

  it('stops showing the orders once the QR is no longer active', async () => {
    const { sent } = cancelHost(NOT_ACTIVE, [[order('o1')]]);
    sent.track({ id: 'o1', status: 'pending', total: 250 }, []);
    await flush();
    await expect(sent.cancel('o1')).rejects.toBe(NOT_ACTIVE);
    expect(sent.orders.value).toEqual([]);
    expect(sent.notActive.value).toBe(true);
  });
});
