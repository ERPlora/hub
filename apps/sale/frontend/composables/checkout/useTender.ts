// The tender of the charge sheet (SALE-F01, F02, F03): which method charges, what the keypad holds, the
// change and, after «Split the payment», the legs taken (each can be edited back into the keypad or
// removed). The total and the cash limit are the server's (`sale.checkout.preview`); this only keeps
// what the person chose and typed, and hands it up — a leg taken, the payments — only in the business's money, never
// before it answers (hub#921). The arithmetic is lib/checkout/tender.ts.
import { computed, type MaybeRefOrGetter, shallowRef, toValue } from 'vue';

import { withRow } from '../../../../../base/frontend/lib/form-rows';
import { cashOverLimit, chosenMethod, isCash } from '../../lib/checkout/methods';
import { type Added, NOTHING_ADDED } from '../../lib/checkout/steps';
import {
  addedTo,
  changeDue,
  type Leg,
  legShort,
  needsTendered,
  paymentsIn,
  pendingLeg,
  remainingCents,
  takingOf,
  type TenderMethod,
} from '../../lib/checkout/tender';
import type { Money } from '../../lib/format';
import type { PaymentIn } from '../../../../../frontend/generated/operation-types/sale';
import { useKeypad } from './useKeypad';

export interface UseTenderOptions<M extends TenderMethod> {
  /** The server's total of this charge; `undefined` while it loads. */
  total: MaybeRefOrGetter<number | undefined>;
  /** The methods offered, cash first. */
  methods: MaybeRefOrGetter<readonly M[]>;
  /** From this total on, no cash (the preview's `cash_limit`). */
  cashLimit: MaybeRefOrGetter<number | null | undefined>;
  /**
   * What the cash limit looks at: the whole operation (the preview's `operation_total`: what a check
   * charged in parts already charged plus all it has left; Ley 7/2012 art. 7). `total` without it.
   */
  operationTotal?: MaybeRefOrGetter<number | undefined>;
  /** The business's money (`useBusinessMoney`; flow business-currency): the keypad types its decimals (none in JPY;
   *  two while it is unknown), and what was typed is handed up only in it (hub#921). */
  money: MaybeRefOrGetter<Money | undefined>;
  /** What the steps of other apps add to the payment being typed (a tip, SALE-F39); nothing without it. */
  added?: MaybeRefOrGetter<Added | undefined>;
}

export function useTender<M extends TenderMethod>(options: UseTenderOptions<M>) {
  const pickedId = shallowRef<string | null>(null);
  const keypad = useKeypad(options.money);
  const splitting = shallowRef(false);
  const legs = shallowRef<Leg[]>([]);
  let legSeq = 0;

  const total = computed(() => toValue(options.total) ?? 0);
  const cashOff = computed(() => cashOverLimit(toValue(options.cashLimit), toValue(options.operationTotal) ?? toValue(options.total)));
  const method = computed<M | undefined>(() => chosenMethod(toValue(options.methods), pickedId.value, cashOff.value));
  const remaining = computed(() => remainingCents(total.value, legs.value));
  const added = computed(() => toValue(options.added) ?? NOTHING_ADDED);
  const typing = computed(() => ({ method: method.value, typed: keypad.typed.value, remaining: remaining.value, total: total.value, splitting: splitting.value }));
  /** The payment being typed: the leg «Add this payment» would take, or the one payment. */
  const pending = computed(() => pendingLeg({ ...typing.value, added: added.value }));
  /** What the steps work theirs out on. */
  const taking = computed(() => takingOf(typing.value));
  const change = computed(() => changeDue([...(splitting.value ? legs.value : []), ...(pending.value ? [pending.value] : [])]));
  /** Cash handed over that does not cover what the payment pays and what is added to it. */
  const short = computed(() => !!pending.value && legShort(pending.value));
  /** What is charged: the sale and what the steps add to its payments. */
  const due = computed(() => total.value + (splitting.value ? legs.value.reduce((sum, leg) => sum + addedTo(leg), 0) : added.value.amount));

  /** Chooses a method; cash over the legal limit is refused (`false`): the sheet says why. */
  function pick(next: M): boolean {
    if (cashOff.value && isCash(next)) return false;
    pickedId.value = next.id;
    if (!needsTendered(next) && !splitting.value) keypad.hold(0);
    return true;
  }

  function startSplit(): void {
    if (total.value > 0) splitting.value = true;
  }

  /** Takes the leg «Add this payment» shows, with what is added to it, once the business's money is known; a short one
   *  is not taken. */
  function addLeg(): void {
    const leg = toValue(options.money) && splitting.value ? pending.value : undefined;
    if (!leg || legShort(leg)) return;
    legs.value = withRow(legs.value, { ...leg, id: `leg-${++legSeq}` });
    keypad.hold(0);
  }

  function removeLeg(id: string): void {
    legs.value = legs.value.filter((leg) => leg.id !== id);
  }

  /** Back to the keypad with its method and what was handed over, to be taken again. */
  function editLeg(id: string): void {
    const leg = legs.value.find((l) => l.id === id);
    if (!leg) return;
    removeLeg(id);
    pickedId.value = leg.method.id;
    keypad.hold(leg.tendered, true);
  }

  /** The payments of `sale.sale.complete`, with what is added to each; none until the business's money is known. */
  function payments(): PaymentIn[] | undefined {
    if (!toValue(options.money)) return undefined;
    return paymentsIn({ total: total.value, method: method.value, typed: keypad.typed.value, splitting: splitting.value, legs: legs.value, added: added.value });
  }

  const { typed, press } = keypad;
  return { method, typed, cashOff, splitting, legs, remaining, taking, change, short, due, pick, press, startSplit, addLeg, editLeg, removeLeg, payments };
}

export type Tender<M extends TenderMethod = TenderMethod> = ReturnType<typeof useTender<M>>;
