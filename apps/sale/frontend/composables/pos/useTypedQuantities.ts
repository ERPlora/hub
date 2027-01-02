// What the check holds typed and not saved, line by line: a figure that reads two ways, which the line's stepper keeps
// and tells of, and the words of a figure the server refused, which the stepper keeps under it. While either is there,
// what goes on from the check (the round to the kitchen, the charge) does not: it would go on with the figure from before.
// Only the lines of the check on screen count, so what another check left behind never stops this one.
import { inject, type InjectionKey, provide, shallowRef } from 'vue';

import type { OrderLineOut, OrderOut } from '../../../../../frontend/generated/operation-types/sale';
import type { WriteResult } from './useTill';

export type TypedQuantities = ReturnType<typeof createTypedQuantities>;

/** Neither sent to the kitchen nor paid with a voucher: the line still has its stepper. */
const hasStepper = (line: OrderLineOut) => !line.fired_at && !line.paid_by_voucher;

export function createTypedQuantities(t: (key: string) => string) {
  const doubts = shallowRef<ReadonlySet<string>>(new Set());
  const refusals = shallowRef<ReadonlyMap<string, string>>(new Map());

  function unsettled(lineId: string, holds: boolean): void {
    const next = new Set(doubts.value);
    if (holds) next.add(lineId);
    else next.delete(lineId);
    doubts.value = next;
  }

  /** A figure is asked for the line: the words of its last refusal go. */
  function asked(lineId: string): void {
    if (!refusals.value.has(lineId)) return;
    const next = new Map(refusals.value);
    next.delete(lineId);
    refusals.value = next;
  }

  /** The figure asked for `line` was refused: its stepper keeps the words; `false` for a line without one. */
  function refused(line: OrderLineOut, words: string): boolean {
    if (!hasStepper(line)) return false;
    refusals.value = new Map(refusals.value).set(line.id, words);
    return true;
  }

  const refusalOf = (lineId: string) => refusals.value.get(lineId) ?? '';

  /** Every quantity typed on the lines of `check` that still have their stepper is saved; else the words that say so. */
  function verdict(check: OrderOut | null): WriteResult {
    const waiting = (check?.lines ?? []).some(
      (line) => hasStepper(line) && (doubts.value.has(line.id) || refusals.value.has(line.id)),
    );
    return waiting ? { ok: false, message: t('sale.pos.quantityUnsaved') } : { ok: true };
  }

  return { unsettled, asked, refused, refusalOf, verdict };
}

type LineSide = Pick<TypedQuantities, 'unsettled' | 'refusalOf'>;

const TYPED_QUANTITIES: InjectionKey<LineSide> = Symbol('typed-quantities');

/** The typed quantities of the check on screen, shared with the steppers of its lines (`useTypedQuantity`). */
export function provideTypedQuantities(t: (key: string) => string): TypedQuantities {
  const typed = createTypedQuantities(t);
  provide(TYPED_QUANTITIES, typed);
  return typed;
}

/** What the stepper of a line tells and says; outside a till, nothing. */
export function useTypedQuantity(): LineSide {
  return inject(TYPED_QUANTITIES, { unsettled: () => undefined, refusalOf: () => '' });
}
