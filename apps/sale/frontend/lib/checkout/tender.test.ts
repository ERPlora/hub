// The arithmetic of the charge sheet's tender (SALE-F01, F02, F03): what the keypad types, what is left
// to cover, the change and the `payments` the charge sends. Only what the person types is worked out
// here; the amount to charge is always the server's preview, and the server re-checks every leg.
import { describe, expect, it } from 'vitest';

import {
  centsToTyped,
  changeDue,
  keypadAmount,
  type Leg,
  legShort,
  needsTendered,
  paymentsIn,
  pendingLeg,
  planLeg,
  pushKey,
  remainingCents,
  type TenderMethod,
  typedCents,
} from './tender';

const CASH: TenderMethod = { id: 'm-cash', display_name: 'Cash', type: 'cash', requires_change: true };
const CARD: TenderMethod = { id: 'm-card', display_name: 'Card', type: 'card', requires_change: false };

/** The keys pressed one after the other on a keypad of `decimals` (two: euros). */
const type = (keys: string[], decimals = 2): string => keys.reduce((typed, key) => pushKey(typed, key, decimals), '');

const leg = (method: TenderMethod, amount: number, tendered = amount, id = `${method.id}-${amount}`): Leg => ({ id, method, amount, tendered });
/** What a step (the tip) adds to a payment. */
const TIP = (amount: number) => ({ amount, label: 'Tip', issue: '' });

describe('the keypad', () => {
  it('appends digits and clears with C', () => {
    expect(type(['1', '2', '5'])).toBe('125');
    expect(pushKey('125', 'C', 2)).toBe('');
  });

  it('takes one separator and two decimals at most (euros)', () => {
    expect(type(['1', '2', '.', '5', '0', '7'])).toBe('12.50');
    expect(type(['1', '.', '.', '5'])).toBe('1.5');
    expect(pushKey('', '.', 2)).toBe('0.');
  });

  it('stops at nine characters', () => {
    expect(type(['1', '2', '3', '4', '5', '6', '7', '8', '9', '1'])).toBe('123456789');
  });

  it('reads what it typed as cents, without float rounding', () => {
    expect(typedCents('', 2)).toBe(0);
    expect(typedCents('12', 2)).toBe(1200);
    expect(typedCents('12.5', 2)).toBe(1250);
    expect(typedCents('12.05', 2)).toBe(1205);
    expect(typedCents('0.', 2)).toBe(0);
    expect(typedCents('19.99', 2)).toBe(1999);
  });

  it('writes cents back as the text it reads (a leg brought back to the keypad)', () => {
    expect(centsToTyped(1250, 2)).toBe('12.50');
    expect(centsToTyped(5, 2)).toBe('0.05');
    expect(typedCents(centsToTyped(123456, 2), 2)).toBe(123456);
  });

  it('types the business’s currency with its decimals: the yen has no separator and no cents (flow business-currency)', () => {
    expect(type(['1', '0', '.', '0', '0'], 0)).toBe('1000');
    expect(typedCents('1000', 0)).toBe(1000);
    expect(centsToTyped(1000, 0)).toBe('1000');
    expect(typedCents(centsToTyped(5003, 0), 0)).toBe(5003);
  });
});

describe('the legs of a split payment', () => {
  it('cash asks what was handed over; other methods charge the exact amount', () => {
    expect([needsTendered(CASH), needsTendered(CARD), needsTendered(undefined)]).toEqual([true, false, false]);
  });

  it('what is left is the total minus the legs, never below 0', () => {
    expect(remainingCents(5000, [])).toBe(5000);
    expect(remainingCents(5000, [leg(CARD, 2000), leg(CASH, 1000, 2000)])).toBe(2000);
    expect(remainingCents(5000, [leg(CARD, 6000)])).toBe(0);
  });

  it('a leg with nothing typed covers all that is left', () => {
    expect(planLeg(CARD, 0, 3000)).toEqual({ amount: 3000, tendered: 3000 });
  });

  it('a leg takes what was typed, up to what is left', () => {
    expect(planLeg(CARD, 1000, 3000)).toEqual({ amount: 1000, tendered: 1000 });
    expect(planLeg(CARD, 5000, 3000)).toEqual({ amount: 3000, tendered: 3000 });
  });

  it('cash handed over beyond what is left pays what is left and gives change', () => {
    expect(planLeg(CASH, 5000, 3000)).toEqual({ amount: 3000, tendered: 5000 });
  });

  it('the keypad shows what was typed; in a split with nothing typed, all that is left', () => {
    expect(keypadAmount(0, 3000, true)).toBe(3000);
    expect(keypadAmount(1000, 3000, true)).toBe(1000);
    expect(keypadAmount(0, 3000, false)).toBe(0);
    expect(keypadAmount(5000, 3000, false)).toBe(5000);
  });

  it('nothing to take without a method or with nothing left', () => {
    expect(planLeg(undefined, 1000, 3000)).toBeUndefined();
    expect(planLeg(CASH, 1000, 0)).toBeUndefined();
  });

  it('the change comes only out of cash, never shared out', () => {
    expect(changeDue([leg(CARD, 2000), leg(CASH, 3000, 5000)])).toBe(2000);
    expect(changeDue([leg(CARD, 2000, 2500)])).toBe(0);
  });

  it('the change of a cash leg takes off what the steps add to it as well', () => {
    expect(changeDue([{ ...leg(CASH, 3000, 5000), added: TIP(300) }, { ...leg(CARD, 1000), added: TIP(100) }])).toBe(1700);
    expect(changeDue([{ ...leg(CASH, 1000), added: TIP(100) }])).toBe(0);
  });

  it('what cash was handed over has to cover what the leg pays and what is added to it; another method charges both', () => {
    expect(legShort({ ...leg(CASH, 3000, 3200), added: TIP(300) })).toBe(true);
    expect(legShort({ ...leg(CASH, 3000, 3300), added: TIP(300) })).toBe(false);
    expect(legShort({ ...leg(CASH, 1000), added: TIP(300) })).toBe(true);
    expect(legShort({ ...leg(CARD, 1000), added: TIP(300) })).toBe(false);
    expect(legShort(leg(CASH, 3000, 3200))).toBe(false);
  });
});

describe('the payment being typed', () => {
  const base = { typed: 0, remaining: 3000, total: 4250, splitting: false, added: TIP(50) };

  it('one payment: the sale, in cash with what was handed over, with what the steps add to it', () => {
    expect(pendingLeg({ ...base, method: CASH, typed: 5000 })).toMatchObject({ method: CASH, amount: 4250, tendered: 5000, added: TIP(50) });
    expect(pendingLeg({ ...base, method: CARD })).toMatchObject({ amount: 4250, tendered: 4250 });
  });

  it('split: the leg «Add this payment» would take, with what the steps add to it', () => {
    expect(pendingLeg({ ...base, method: CASH, typed: 5000, splitting: true })).toMatchObject({ amount: 3000, tendered: 5000, added: TIP(50) });
    expect(pendingLeg({ ...base, method: CARD, typed: 1000, splitting: true })).toMatchObject({ amount: 1000, tendered: 1000 });
    expect(pendingLeg({ ...base, method: CARD, remaining: 0, splitting: true })).toBeUndefined();
  });

  it('split in cash: what is added comes out of what was handed over, and the rest pays the sale (hub#4061)', () => {
    const cash = { ...base, method: CASH, splitting: true };
    expect(pendingLeg({ ...cash, typed: 1000 })).toMatchObject({ amount: 950, tendered: 1000 });
    expect(pendingLeg({ ...cash, typed: 2999 })).toMatchObject({ amount: 2949, tendered: 2999 });
    expect(pendingLeg({ ...cash, typed: 3050 })).toMatchObject({ amount: 3000, tendered: 3050 });
    // Nothing typed: all that is left, and what is added, exactly.
    expect(pendingLeg({ ...cash, typed: 0 })).toMatchObject({ amount: 3000, tendered: 3050 });
  });

  it('split in cash: short when all that is left is not covered with what is added, or when it is not even that', () => {
    const cash = { ...base, method: CASH, splitting: true };
    const short = (typed: number) => legShort(pendingLeg({ ...cash, typed })!);
    expect([3000, 3049, 3050, 50, 51].map(short)).toEqual([true, true, false, true, false]);
  });

  it('none without a method', () => {
    expect(pendingLeg({ ...base, method: undefined })).toBeUndefined();
  });
});

describe('the payments the charge sends', () => {
  const single = { total: 4250, legs: [] as Leg[], splitting: false };

  it('cash: the method and what was handed over; the server works out the amount', () => {
    expect(paymentsIn({ ...single, method: CASH, typed: 5000 })).toEqual([{ method_id: 'm-cash', tendered: 5000 }]);
  });

  it('another method: just the method, for the exact amount', () => {
    expect(paymentsIn({ ...single, method: CARD, typed: 0 })).toEqual([{ method_id: 'm-card' }]);
  });

  it('split: one payment per leg with its amount, and what cash was handed over only when it gave change', () => {
    const legs = [leg(CARD, 2000), leg(CASH, 1250, 1250), leg(CASH, 1000, 2000)];
    expect(paymentsIn({ total: 4250, legs, splitting: true, method: CASH, typed: 0 })).toEqual([
      { method_id: 'm-card', amount: 2000 },
      { method_id: 'm-cash', amount: 1250 },
      { method_id: 'm-cash', amount: 1000, tendered: 2000 },
    ]);
  });

  it('what the steps add goes on the one payment, apart from it and named', () => {
    expect(paymentsIn({ ...single, method: CARD, typed: 0, added: TIP(120) })).toEqual([{ method_id: 'm-card', extra: 120, extra_label: 'Tip' }]);
    expect(paymentsIn({ ...single, method: CASH, typed: 5000, added: TIP(120) })).toEqual([
      { method_id: 'm-cash', tendered: 5000, extra: 120, extra_label: 'Tip' },
    ]);
    expect(paymentsIn({ ...single, method: CARD, typed: 0, added: TIP(0) })).toEqual([{ method_id: 'm-card' }]);
  });

  it('split: each leg carries what was added to it, and only to it', () => {
    const legs = [{ ...leg(CARD, 2000), added: TIP(200) }, leg(CARD, 1250), { ...leg(CASH, 1000, 2000), added: TIP(150) }];
    expect(paymentsIn({ total: 4250, legs, splitting: true, method: CASH, typed: 0, added: TIP(999) })).toEqual([
      { method_id: 'm-card', amount: 2000, extra: 200, extra_label: 'Tip' },
      { method_id: 'm-card', amount: 1250 },
      { method_id: 'm-cash', amount: 1000, tendered: 2000, extra: 150, extra_label: 'Tip' },
    ]);
  });

  it('a check worth nothing (all comps) is charged with no payment', () => {
    expect(paymentsIn({ ...single, total: 0, method: CASH, typed: 0 })).toEqual([]);
  });
});
