// `useTablePay(api, code)` (REDSYS-F03): the table's page reads what is left to pay, and the payment this phone started,
// as soon as it opens, alongside its menu: «See the check» and «Your payment» are there with the menu instead of pushing
// it down once it is painted. Paying starts the payment through the public door, keeps it and leaves for the bank's page.
import { type ApiClient } from '@erplora/ui/sdk';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';

import { CHECK } from '../__tests__/table-check';
import type { TablePaymentOut, TablePayOut } from '../../../../frontend/generated/operation-types/online_order';
import { useTablePay } from './useTablePay';

const CODE = 'c'.repeat(22);
const STARTED: TablePayOut = { id: 'pay-2', url: 'https://sis-t.redsys.es:25443/sis/realizarPago', fields: { Ds_Signature: 's' } };
const UNCONFIRMED: TablePaymentOut = { id: 'pay-1', status: 'unconfirmed', amount: 2550, started_at: '2026-12-04T13:05:00Z' };

function host() {
  const answers: Record<string, unknown> = {
    'online_order.public.check': CHECK,
    'online_order.public.payment': UNCONFIRMED,
    'online_order.public.pay': STARTED,
  };
  const call = vi.fn(async (op: string) => answers[op]);
  let pay!: ReturnType<typeof useTablePay>;
  mount(
    defineComponent({
      setup() {
        pay = useTablePay({ call } as unknown as ApiClient, CODE);
        return () => h('div');
      },
    }),
  );
  return { pay, call };
}

beforeEach(() => sessionStorage.clear());
afterEach(() => vi.restoreAllMocks());

describe('useTablePay', () => {
  it('reads the check and the payment this phone started as soon as the page opens', async () => {
    sessionStorage.setItem(`online_order.payment.${CODE}`, 'pay-1');
    const s = host();
    expect(s.call.mock.calls.map(([op]) => op)).toEqual(['online_order.public.payment', 'online_order.public.check']);
    await vi.waitFor(() => expect(s.pay.check.value).toEqual(CHECK));
    expect(s.pay.payment.value).toEqual(UNCONFIRMED);
  });

  it('pays the check it read, keeps the payment and leaves for the bank’s page', async () => {
    const submit = vi.spyOn(HTMLFormElement.prototype, 'submit').mockImplementation(() => {});
    const s = host();
    await vi.waitFor(() => expect(s.pay.check.value).toEqual(CHECK));
    await s.pay.pay();
    expect(s.call).toHaveBeenCalledWith('online_order.public.pay', { code: CODE, order_id: 'order-1', version: 3 });
    expect([sessionStorage.getItem(`online_order.payment.${CODE}`), submit.mock.calls.length, s.pay.paying.value]).toEqual([
      'pay-2',
      1,
      true,
    ]);
  });
});
