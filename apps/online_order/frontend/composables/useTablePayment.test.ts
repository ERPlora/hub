// `useTablePayment(api, code)` (REDSYS-F04): the payment a customer's phone started from its table's page. Its id is
// kept in the tab's session storage by the table's code, so coming back from the bank, or reloading, finds it; it is read
// through the public door with the code, again every few seconds while the bank has not confirmed it or its money is
// being returned, and no more once it is decided. Two minutes after the payment started without the bank's confirmation,
// the page says so, also right after a reload. A read that does not get through keeps what is painted and says it is
// reconnecting; a payment the door does not know is forgotten.
import { ApiError, type ApiClient } from '@erplora/ui/sdk';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';

import type { TablePaymentOut } from '../../../../frontend/generated/operation-types/online_order';
import { REREAD_MS } from './rereadWhile';
import { CONFIRMATION_WAIT_MS, useTablePayment } from './useTablePayment';

const CODE = 'c'.repeat(22);
const KEY = `online_order.payment.${CODE}`;
const NOT_FOUND = new ApiError(404, 'online_order.payment_not_found', 'That payment does not exist.');
/** As the door writes it, to the microsecond. */
const STARTED = '2026-12-04T13:05:00.250000Z';

function payment(status: TablePaymentOut['status'], id = 'pay-1'): TablePaymentOut {
  return { id, status, amount: 2550, started_at: STARTED };
}

type Answer = TablePaymentOut | Error;

function host(answers: Answer[]) {
  const call = vi.fn<(op: string, input: { code: string; id: string }) => Promise<TablePaymentOut>>(async () => {
    const answer = answers.length > 1 ? answers.shift()! : answers[0];
    if (answer instanceof Error) throw answer;
    return answer;
  });
  let paying!: ReturnType<typeof useTablePayment>;
  const wrapper = mount(
    defineComponent({
      setup() {
        paying = useTablePayment({ call } as unknown as ApiClient, CODE);
        return () => h('div');
      },
    }),
  );
  return { paying, call, wrapper };
}

const flush = () => vi.advanceTimersByTimeAsync(0);
const asked = (call: ReturnType<typeof host>['call']) => call.mock.calls.map(([op, input]) => [op, input]);

/** The page opens `after` ms after the customer went to pay. */
function openedAfter(after: number): void {
  vi.setSystemTime(Date.parse(STARTED) + after);
}

beforeEach(() => {
  vi.useFakeTimers();
  openedAfter(0);
  sessionStorage.clear();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('useTablePayment', () => {
  it('reads nothing while this phone has started no payment at the table', async () => {
    const s = host([payment('paid')]);
    await flush();
    expect(s.call).not.toHaveBeenCalled();
    expect(s.paying.payment.value).toBeNull();
  });

  it('keeps the payment it starts by the table’s code, so the page finds it back from the bank', async () => {
    const first = host([payment('unconfirmed')]);
    first.paying.track('pay-1');
    first.wrapper.unmount();
    expect(sessionStorage.getItem(KEY)).toBe('pay-1');

    const back = host([payment('paid')]);
    await flush();
    expect(asked(back.call)).toEqual([['online_order.public.payment', { code: CODE, id: 'pay-1' }]]);
    expect(back.paying.payment.value).toEqual(payment('paid'));
  });

  it('reads it again every few seconds until the bank confirms it, and no more', async () => {
    sessionStorage.setItem(KEY, 'pay-1');
    const s = host([payment('unconfirmed'), payment('unconfirmed'), payment('paid')]);
    await flush();
    await vi.advanceTimersByTimeAsync(REREAD_MS * 2);
    expect(s.paying.payment.value?.status).toBe('paid');
    await vi.advanceTimersByTimeAsync(REREAD_MS * 3);
    expect(s.call).toHaveBeenCalledTimes(3);
  });

  it('reads it again while its money is being returned, until it is', async () => {
    sessionStorage.setItem(KEY, 'pay-1');
    const s = host([payment('refund_pending'), payment('refunded')]);
    await flush();
    await vi.advanceTimersByTimeAsync(REREAD_MS);
    expect(s.paying.payment.value?.status).toBe('refunded');
    await vi.advanceTimersByTimeAsync(REREAD_MS * 3);
    expect(s.call).toHaveBeenCalledTimes(2);
  });

  it('says the bank’s confirmation is late after two minutes waiting for it, not before', async () => {
    sessionStorage.setItem(KEY, 'pay-1');
    const s = host([payment('unconfirmed')]);
    await flush();
    await vi.advanceTimersByTimeAsync(CONFIRMATION_WAIT_MS - REREAD_MS);
    expect(s.paying.late.value).toBe(false);
    await vi.advanceTimersByTimeAsync(REREAD_MS);
    expect(s.paying.late.value).toBe(true);
  });

  it('reloaded over two minutes after the payment started, says at once that the confirmation is late', async () => {
    openedAfter(CONFIRMATION_WAIT_MS + 20_000);
    sessionStorage.setItem(KEY, 'pay-1');
    const s = host([payment('unconfirmed')]);
    await flush();
    expect(s.paying.late.value).toBe(true);
  });

  it('counts the two minutes from when the payment started, not from when the page opened', async () => {
    openedAfter(60_000);
    sessionStorage.setItem(KEY, 'pay-1');
    const s = host([payment('unconfirmed')]);
    await flush();
    await vi.advanceTimersByTimeAsync(CONFIRMATION_WAIT_MS - 60_000 - 1);
    expect(s.paying.late.value).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(s.paying.late.value).toBe(true);
  });

  it('waits no longer than two minutes from opening when the phone’s clock is behind the payment’s start', async () => {
    openedAfter(-5 * 60_000);
    sessionStorage.setItem(KEY, 'pay-1');
    const s = host([payment('unconfirmed')]);
    await flush();
    await vi.advanceTimersByTimeAsync(CONFIRMATION_WAIT_MS);
    expect(s.paying.late.value).toBe(true);
  });

  it('counts a second payment from its own start, not from what was left of the first', async () => {
    sessionStorage.setItem(KEY, 'pay-1');
    const again = { ...payment('unconfirmed', 'pay-2'), started_at: new Date(Date.parse(STARTED) + 90_000).toISOString() };
    const s = host([payment('unconfirmed'), payment('not_paid'), again]);
    await flush();
    await vi.advanceTimersByTimeAsync(90_000);
    s.paying.track('pay-2');
    await flush();
    await vi.advanceTimersByTimeAsync(CONFIRMATION_WAIT_MS - 1);
    expect(s.paying.late.value).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(s.paying.late.value).toBe(true);
  });

  it('is no longer late once the bank answers', async () => {
    sessionStorage.setItem(KEY, 'pay-1');
    const waiting = Array.from({ length: CONFIRMATION_WAIT_MS / REREAD_MS + 1 }, () => payment('unconfirmed'));
    const s = host([...waiting, payment('not_paid')]);
    await flush();
    await vi.advanceTimersByTimeAsync(CONFIRMATION_WAIT_MS);
    expect(s.paying.late.value).toBe(true);
    await vi.advanceTimersByTimeAsync(REREAD_MS);
    expect([s.paying.payment.value?.status, s.paying.late.value]).toEqual(['not_paid', false]);
  });

  it('keeps what it painted and says it is reconnecting while a read does not get through, then goes on', async () => {
    sessionStorage.setItem(KEY, 'pay-1');
    const s = host([payment('unconfirmed'), new ApiError(0, 'client_error', 'offline'), payment('paid')]);
    await flush();
    await vi.advanceTimersByTimeAsync(REREAD_MS);
    expect([s.paying.payment.value?.status, s.paying.reconnecting.value]).toEqual(['unconfirmed', true]);
    await vi.advanceTimersByTimeAsync(REREAD_MS);
    expect([s.paying.payment.value?.status, s.paying.reconnecting.value]).toEqual(['paid', false]);
  });

  it('forgets a payment the table’s page does not know', async () => {
    sessionStorage.setItem(KEY, 'pay-1');
    const s = host([NOT_FOUND]);
    await flush();
    expect([s.paying.payment.value, s.paying.reconnecting.value, sessionStorage.getItem(KEY)]).toEqual([null, false, null]);
    await vi.advanceTimersByTimeAsync(REREAD_MS * 3);
    expect(s.call).toHaveBeenCalledTimes(1);
  });

  it('shows the newest payment it started', async () => {
    sessionStorage.setItem(KEY, 'pay-1');
    const s = host([payment('not_paid'), payment('unconfirmed', 'pay-2')]);
    await flush();
    s.paying.track('pay-2');
    await flush();
    expect(sessionStorage.getItem(KEY)).toBe('pay-2');
    expect(asked(s.call).at(-1)).toEqual(['online_order.public.payment', { code: CODE, id: 'pay-2' }]);
  });
});
