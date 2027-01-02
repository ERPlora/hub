// TablePayment (REDSYS-F04): «Your payment» at the top of the table's page, back from the bank: its amount and how it
// went, with what that means for the customer. While the bank's confirmation does not come it says it is confirming it,
// and after two minutes that the customer should check with the staff before paying again; when a read does not get
// through, that it is reconnecting.
import { HubIcon } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import { mountInShell } from '../__tests__/mount-online-order';
import { MONEY, VISITOR, words } from '../__tests__/table-page';
import en from '../locale/en.json';
import es from '../locale/es.json';
import type { TablePaymentOut } from '../../../../frontend/generated/operation-types/online_order';
import TablePayment from './TablePayment.vue';

function payment(status: TablePaymentOut['status']): TablePaymentOut {
  return { id: 'pay-1', status, amount: 2550, started_at: '2026-12-04T13:05:00Z' };
}

async function setup(status: TablePaymentOut['status'], more: Record<string, unknown> = {}, locale: 'en' | 'es' = 'en') {
  const s = await mountInShell(
    TablePayment,
    { props: { payment: payment(status), money: MONEY, late: false, reconnecting: false, ...more }, locale, session: VISITOR },
    { path: '/p/casa-pepe/order/code', session: VISITOR, messages: { en, es } },
  );
  return { ...s, says: () => words(s.inDoc('oo-payment')!) };
}

describe('TablePayment', () => {
  it.each<[TablePaymentOut['status'], string]>([
    ['unconfirmed', 'Your payment We are confirming your payment €25.50'],
    ['paid', 'Your payment Payment confirmed Stop by the till to pick up your receipt. €25.50'],
    ['partly_refunded', 'Your payment Payment confirmed Stop by the till to pick up your receipt. €25.50'],
    ['not_paid', 'Your payment The payment was not made Try again or pay with the staff. €25.50'],
    [
      'refund_pending',
      'Your payment We are going to return your payment The check had changed while you were paying. Ask the staff. €25.50',
    ],
    ['refunded', 'Your payment We have returned your payment The check had changed while you were paying. Ask the staff. €25.50'],
    ['test', 'Your payment Test payment Nothing was charged and the check is still open. Pay with the staff. €25.50'],
  ])('says how a payment %s went, with its amount', async (status, said) => {
    const s = await setup(status);
    expect(s.says()).toBe(said);
    expect(s.inDoc('oo-payment-status')?.dataset.status).toBe(status);
  });

  it('says it in the customer’s language', async () => {
    const s = await setup('paid', {}, 'es');
    expect(s.says()).toBe('Tu pago Pago confirmado Pasa por caja a recoger tu tique. 25,50 €');
  });

  it('shows it is still at work while it waits for the bank or for the money to be returned', async () => {
    for (const [status, busy] of [
      ['unconfirmed', true],
      ['refund_pending', true],
      ['paid', false],
      ['not_paid', false],
    ] as const) {
      const s = await setup(status);
      expect(s.inDoc('oo-payment-busy') !== null).toBe(busy);
      s.wrapper.unmount();
    }
  });

  it('marks how it went with an icon of its colour once it is decided', async () => {
    for (const [status, mark] of [
      ['paid', 'ion:checkmark-circle success'],
      ['partly_refunded', 'ion:checkmark-circle success'],
      ['not_paid', 'ion:close-circle-outline danger'],
      ['refunded', 'ion:arrow-undo-outline medium'],
      ['test', 'ion:information-circle primary'],
      ['unconfirmed', null],
    ] as const) {
      const s = await setup(status);
      const icon = s.wrapper.findComponent(HubIcon);
      expect(icon.exists() ? `${icon.props('name')} ${(icon.element as HTMLElement & { color?: string }).color}` : null).toBe(mark);
      s.wrapper.unmount();
    }
  });

  it('after two minutes without the bank’s confirmation, tells the customer to check with the staff before paying again', async () => {
    const s = await setup('unconfirmed', { late: true });
    expect(s.says()).toBe(
      'Your payment We are confirming your payment We do not have your bank’s confirmation yet. Check with the staff before paying again. €25.50',
    );
  });

  it('says it is reconnecting while it cannot read how the payment is going, and keeps what it painted', async () => {
    const s = await setup('unconfirmed', { reconnecting: true });
    expect(words(s.inDoc('oo-payment-reconnecting')!)).toBe('Reconnecting…');
    expect(s.says()).toContain('We are confirming your payment');
  });
});
