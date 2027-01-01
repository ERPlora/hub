// The tender state of the charge sheet (SALE-F01, F02, F03): the method (cash first, or the first that
// can charge over the cash limit), the keypad, the change, «Split the payment» with its legs (add, edit,
// remove) and the `payments` it sends. The total and the cash limit are the server's.
import { tapStartedAnAction } from '@erplora/ui/shell';
import { describe, expect, it, vi } from 'vitest';
import { effectScope, ref } from 'vue';

import type { Added } from '../../lib/checkout/steps';
import type { Money } from '../../lib/format';
import type { PaymentMethodOut } from '../../../../../frontend/generated/operation-types/sale';
import { useTender } from './useTender';

vi.mock('@erplora/ui/shell', async (importOriginal) => (await import('../../../../../base/frontend/__tests__/toast-spies')).shellWithTapSpy(importOriginal));

const method = (id: string, type: PaymentMethodOut['type']): PaymentMethodOut => ({
  id,
  name: id,
  display_name: id,
  type,
  sort_order: 0,
  requires_change: type === 'cash',
  allowed: true,
});
const CASH = method('cash', 'cash');
const CARD = method('card', 'card');

function setup(total: number | undefined = 4250, cashLimit: number | null = 100000, decimals = 2) {
  const totalRef = ref(total);
  const methods = ref<PaymentMethodOut[]>([CASH, CARD]);
  const limit = ref(cashLimit);
  /** What the steps add to the payment being typed (a tip). */
  const added = ref<Added | undefined>(undefined);
  const scope = effectScope();
  const money: Money = { currency: decimals === 0 ? 'JPY' : 'EUR', decimals };
  const tender = scope.run(() => useTender({ total: totalRef, methods, cashLimit: limit, money, added }))!;
  const type = (...keys: string[]) => keys.forEach((k) => tender.press(k));
  return { tender, totalRef, methods, limit, added, type };
}

/** A tip of `amount` cents, as the steps add it. */
const tip = (amount: number): Added => ({ amount, label: 'Tip', issue: '', parts: { 'tip.tip': amount } });

describe('useTender: one method', () => {
  it('starts on cash with nothing typed', () => {
    const { tender } = setup();
    expect([tender.method.value?.id, tender.typed.value, tender.splitting.value, tender.legs.value]).toEqual(['cash', 0, false, []]);
  });

  it('types what was handed over and gives the change', () => {
    const { tender, type } = setup();
    type('5', '0');
    expect([tender.typed.value, tender.change.value]).toEqual([5000, 750]);
    type('C');
    expect([tender.typed.value, tender.change.value]).toEqual([0, 0]);
  });

  it('picking another method clears what was typed', () => {
    const { tender, type } = setup();
    type('5', '0');
    expect(tender.pick(CARD)).toBe(true);
    expect([tender.method.value?.id, tender.typed.value]).toEqual(['card', 0]);
  });

  it('the limit looks at the whole operation: a part under it of a check over it refuses cash (Ley 7/2012 art. 7)', () => {
    const totalRef = ref<number | undefined>(50000);
    const scope = effectScope();
    const tender = scope.run(() =>
      useTender({ total: totalRef, operationTotal: () => 120000, methods: [CASH, CARD], cashLimit: 100000, money: { currency: 'EUR', decimals: 2 } }),
    )!;
    expect(tender.cashOff.value).toBe(true);
    expect(tender.method.value?.id).toBe('card');
    expect(tender.pick(CASH)).toBe(false);
  });

  it('over the cash limit it starts on card and refuses cash', () => {
    const { tender } = setup(150000);
    expect(tender.cashOff.value).toBe(true);
    expect(tender.method.value?.id).toBe('card');
    expect(tender.pick(CASH)).toBe(false);
    expect(tender.method.value?.id).toBe('card');
  });

  it('a method that stops being offered falls back to the first one', () => {
    const { tender, methods } = setup();
    tender.pick(CARD);
    methods.value = [CASH];
    expect(tender.method.value?.id).toBe('cash');
  });

  it('pays with the method and what was typed', () => {
    const { tender, type } = setup();
    type('5', '0');
    expect(tender.payments()).toEqual([{ method_id: 'cash', tendered: 5000 }]);
    tender.pick(CARD);
    expect(tender.payments()).toEqual([{ method_id: 'card' }]);
  });
});

describe('useTender: split', () => {
  it('opens only with something to pay', () => {
    const zero = setup(0);
    zero.tender.startSplit();
    expect(zero.tender.splitting.value).toBe(false);
    const { tender } = setup();
    tender.startSplit();
    expect([tender.splitting.value, tender.remaining.value]).toEqual([true, 4250]);
  });

  it('takes no leg while the payment is not split', () => {
    const { tender, type } = setup();
    type('5', '0', '0', '0');
    tender.addLeg();
    expect(tender.legs.value).toEqual([]);
  });

  it('a leg taken says that its tap did something, so a double tap takes one; a short one, that is not taken, does not', () => {
    const { tender, type, added } = setup();
    tender.startSplit();
    added.value = tip(500);
    type('1');
    tender.addLeg();
    expect(tender.legs.value).toEqual([]);
    expect(tapStartedAnAction).not.toHaveBeenCalled();
    type('C', '2', '0');
    tender.addLeg();
    expect(tender.legs.value).toHaveLength(1);
    expect(tapStartedAnAction).toHaveBeenCalledOnce();
  });

  it('a leg takes what was typed, then one with nothing typed covers the rest', () => {
    const { tender, type } = setup();
    tender.startSplit();
    tender.pick(CARD);
    type('2', '0');
    tender.addLeg();
    expect([tender.legs.value.map((l) => [l.method.id, l.amount, l.tendered]), tender.remaining.value, tender.typed.value]).toEqual([
      [['card', 2000, 2000]],
      2250,
      0,
    ]);
    tender.pick(CASH);
    tender.addLeg();
    expect([tender.legs.value.map((l) => [l.method.id, l.amount]), tender.remaining.value]).toEqual([
      [
        ['card', 2000],
        ['cash', 2250],
      ],
      0,
    ]);
    expect(tender.payments()).toEqual([
      { method_id: 'card', amount: 2000 },
      { method_id: 'cash', amount: 2250 },
    ]);
  });

  it('keeps the method chosen for the next leg; nothing to add once covered', () => {
    const { tender } = setup();
    tender.startSplit();
    tender.pick(CARD);
    tender.addLeg();
    expect(tender.method.value?.id).toBe('card');
    tender.addLeg();
    expect(tender.legs.value).toHaveLength(1);
  });

  it('shows the change of cash handed over before the leg is taken, and keeps it after', () => {
    const { tender, type } = setup();
    tender.startSplit();
    type('5', '0');
    expect(tender.change.value).toBe(750);
    tender.addLeg();
    expect([tender.legs.value[0].amount, tender.legs.value[0].tendered, tender.change.value]).toEqual([4250, 5000, 750]);
    expect(tender.payments()).toEqual([{ method_id: 'cash', amount: 4250, tendered: 5000 }]);
  });

  it('edits a leg: back to the keypad with its method and amount, the next key replacing it', () => {
    const { tender, type } = setup();
    tender.startSplit();
    tender.pick(CARD);
    type('2', '0');
    tender.addLeg();
    tender.pick(CASH);
    tender.editLeg(tender.legs.value[0].id);
    expect([tender.legs.value, tender.method.value?.id, tender.typed.value, tender.remaining.value]).toEqual([[], 'card', 2000, 4250]);
    type('3');
    expect(tender.typed.value).toBe(300);
  });

  it('removes a leg: its amount goes back to what is left', () => {
    const { tender } = setup();
    tender.startSplit();
    tender.pick(CARD);
    tender.addLeg();
    tender.removeLeg(tender.legs.value[0].id);
    expect([tender.legs.value, tender.remaining.value]).toEqual([[], 4250]);
  });
});

describe('useTender: the business’s currency (flow business-currency)', () => {
  it('types yen as yen: no decimals, no separator, and the change in yen', () => {
    const { tender, type } = setup(4250, null, 0);
    type('5', '.', '0', '0', '0');
    expect([tender.typed.value, tender.change.value]).toEqual([5000, 750]);
  });

  it('a leg brought back to the keypad keeps its yen', () => {
    const { tender, type } = setup(4250, null, 0);
    tender.startSplit();
    type('1', '0', '0', '0');
    tender.addLeg();
    tender.editLeg(tender.legs.value[0].id);
    expect(tender.typed.value).toBe(1000);
  });
});

describe('useTender: before the business answers its money (hub#921)', () => {
  const YEN: Money = { currency: 'JPY', decimals: 0 };
  /** The tender of a charge of 1500 yen whose business has not answered yet. */
  function waiting() {
    const money = ref<Money | undefined>(undefined);
    const tender = effectScope().run(() => useTender({ total: 1500, methods: [CASH, CARD], cashLimit: null, money }))!;
    ['1', '5', '0', '0'].forEach((k) => tender.press(k));
    return { money, tender };
  }

  it('hands no payments up until it answers; then what was typed is read in its money', () => {
    const { money, tender } = waiting();
    expect(tender.payments()).toBeUndefined();
    money.value = YEN;
    expect(tender.payments()).toEqual([{ method_id: 'cash', tendered: 1500 }]);
  });

  it('takes no leg until it answers', () => {
    const { money, tender } = waiting();
    tender.startSplit();
    tender.addLeg();
    expect(tender.legs.value).toEqual([]);
    money.value = YEN;
    tender.addLeg();
    expect(tender.legs.value.map(({ amount, tendered }) => [amount, tendered])).toEqual([[1500, 1500]]);
  });
});

describe('useTender: what the steps add (SALE-F39)', () => {
  it('one payment: what is charged is the sale and what is added, the change takes both off and the payment carries it', () => {
    const { tender, added, type } = setup();
    added.value = tip(50);
    type('5', '0');
    expect([tender.due.value, tender.change.value]).toEqual([4300, 700]);
    expect(tender.payments()).toEqual([{ method_id: 'cash', tendered: 5000, extra: 50, extra_label: 'Tip' }]);
  });

  it('says what the payment being typed pays of the sale and what cash was handed over for it', () => {
    const { tender, type } = setup();
    type('5', '0');
    expect(tender.taking.value).toEqual({ amount: 4250, tendered: 5000 });
    tender.pick(CARD);
    expect(tender.taking.value).toEqual({ amount: 4250, tendered: 0 });
    tender.startSplit();
    type('2', '0');
    expect(tender.taking.value).toEqual({ amount: 2000, tendered: 0 });
    tender.addLeg();
    tender.pick(CASH);
    type('5', '0');
    expect(tender.taking.value).toEqual({ amount: 2250, tendered: 5000 });
    tender.addLeg();
    expect(tender.taking.value).toBeUndefined();
  });

  it('split: each leg takes what is added to it then; «Remaining» counts only the sale and what is charged adds them all up', () => {
    const { tender, added, type } = setup();
    tender.startSplit();
    tender.pick(CARD);
    type('2', '0');
    added.value = tip(200);
    tender.addLeg();
    added.value = tip(100);
    tender.pick(CASH);
    tender.addLeg();
    expect(tender.legs.value.map((leg) => [leg.method.id, leg.amount, leg.added?.amount])).toEqual([
      ['card', 2000, 200],
      ['cash', 2250, 100],
    ]);
    expect([tender.remaining.value, tender.due.value]).toEqual([0, 4550]);
    expect(tender.payments()).toEqual([
      { method_id: 'card', amount: 2000, extra: 200, extra_label: 'Tip' },
      { method_id: 'cash', amount: 2250, tendered: 2350, extra: 100, extra_label: 'Tip' },
    ]);
  });

  it('split in cash: the tip comes out of what was handed over, and the steps keep working on what was typed (hub#4061)', () => {
    const { tender, added, type } = setup(400);
    tender.startSplit();
    type('2');
    expect(tender.taking.value).toEqual({ amount: 200, tendered: 200 });
    added.value = tip(20);
    expect(tender.taking.value).toEqual({ amount: 200, tendered: 200 });
    tender.addLeg();
    expect(tender.legs.value.map(({ amount, tendered }) => [amount, tendered])).toEqual([[180, 200]]);
    expect([tender.remaining.value, tender.change.value]).toEqual([220, 0]);
    expect(tender.payments()).toEqual([{ method_id: 'cash', amount: 180, tendered: 200, extra: 20, extra_label: 'Tip' }]);
  });

  it('cash handed over beyond what is left that does not cover what is added is short: the leg is not taken until it does', () => {
    const { tender, added, type } = setup();
    tender.startSplit();
    added.value = tip(300);
    type('4', '3');
    expect([tender.short.value, tender.change.value]).toEqual([true, 0]);
    tender.addLeg();
    expect(tender.legs.value).toEqual([]);
    type('C', '4', '6');
    expect([tender.short.value, tender.change.value]).toEqual([false, 50]);
    tender.addLeg();
    expect(tender.legs.value.map(({ amount, tendered, added }) => [amount, tendered, added?.amount])).toEqual([[4250, 4600, 300]]);
    expect([tender.short.value, tender.change.value]).toEqual([false, 50]);
  });
});
