// The tender of the charge sheet (SALE-F01, F02, F03): the keypad's text, the legs of a split payment,
// the change and the `payments` of `sale.sale.complete`. Only the arithmetic of what the person types
// lives here: the amount to charge is the server's preview (`sale.checkout.preview`), and the server
// re-checks every leg (`sale.payments_do_not_match_total`, `sale.insufficient_tendered`). Money is whole
// cents (minor units); the keypad types the business's currency with its decimals (none in JPY) and '.' as its
// separator, whatever the page's language shows.
import type { PaymentIn } from '../../operations/checkout';
import type { PaymentMethodOut } from '../../operations/settings';
import type { Added } from './steps';

/** What the tender needs of a payment method. */
export type TenderMethod = Pick<PaymentMethodOut, 'id' | 'display_name' | 'type' | 'requires_change'>;

/** One leg of a split payment: its method, what it pays of the sale, what was handed over (cash gives change) and what
 *  the steps of other apps add to it (a tip), on top of what it pays. */
export interface Leg {
  id: string;
  method: TenderMethod;
  amount: number;
  tendered: number;
  added?: Added;
}

const MAX_TYPED = 9;

/** The keypad: digits, one '.' and the currency's `decimals` at most (none: no '.'), nine characters; 'C' clears. */
export function pushKey(typed: string, key: string, decimals: number): string {
  if (key === 'C') return '';
  if (key === '.') return typed.includes('.') || decimals === 0 ? typed : `${typed || '0'}.`.slice(0, MAX_TYPED);
  const dot = typed.indexOf('.');
  if (dot >= 0 && typed.length - dot - 1 >= decimals) return typed;
  return `${typed}${key}`.slice(0, MAX_TYPED);
}

/** The keypad's text as minor units of a currency of `decimals`, from its digits (no float rounding); nothing
 *  typed is 0. */
export function typedCents(typed: string, decimals: number): number {
  const [whole = '', fraction = ''] = typed.split('.');
  const digits = `${whole || '0'}${fraction.padEnd(decimals, '0').slice(0, decimals)}`;
  return /^\d+$/.test(digits) ? Number.parseInt(digits, 10) : 0;
}

/** Minor units back to the text the keypad reads (1250 → «12.50»; 1000 yen → «1000»): a leg brought back to be
 *  edited. */
export function centsToTyped(cents: number, decimals: number): string {
  const whole = String(Math.max(0, Math.round(cents)));
  if (decimals === 0) return whole;
  const digits = whole.padStart(decimals + 1, '0');
  return `${digits.slice(0, -decimals)}.${digits.slice(-decimals)}`;
}

/** Cash asks what was handed over and gives change; any other method charges the exact amount. */
export function needsTendered(method: TenderMethod | undefined): boolean {
  return !!method?.requires_change;
}

/** What is left to cover once the legs are taken; never below 0. */
export function remainingCents(total: number, legs: readonly Leg[]): number {
  return Math.max(0, total - legs.reduce((sum, leg) => sum + leg.amount, 0));
}

/** The leg «Add this payment» would take now: what was typed (all that is left if nothing), up to what
 *  is left; cash handed over beyond it is kept as tendered, so the change shows before it is taken. */
export function planLeg(
  method: TenderMethod | undefined,
  typed: number,
  remaining: number,
): { amount: number; tendered: number } | undefined {
  if (!method || remaining <= 0) return undefined;
  const amount = typed > 0 ? Math.min(typed, remaining) : remaining;
  return { amount, tendered: needsTendered(method) && typed > amount ? typed : amount };
}

export interface PendingState {
  method: TenderMethod | undefined;
  /** What the keypad holds, in cents. */
  typed: number;
  /** What a split has left to cover. */
  remaining: number;
  /** The server's total of this charge. */
  total: number;
  splitting: boolean;
}

/** What the payment being typed covers before anything is added to it: in a split, what was typed up to what is left;
 *  else the whole sale, cash with what was handed over. */
function pendingPlan(state: PendingState): Pick<Leg, 'amount' | 'tendered'> | undefined {
  if (!state.method) return undefined;
  if (state.splitting) return planLeg(state.method, state.typed, state.remaining);
  return { amount: state.total, tendered: needsTendered(state.method) ? state.typed : state.total };
}

/** What the steps work theirs out on: what the payment being typed covers and what cash was handed over for it, before
 *  anything is added. A tip that changed it would change itself. */
export function takingOf(state: PendingState): Pick<Leg, 'amount' | 'tendered'> | undefined {
  const plan = pendingPlan(state);
  return plan && { amount: plan.amount, tendered: needsTendered(state.method) ? plan.tendered : 0 };
}

/** The payment being typed, with what the steps add to it: in a split, the leg «Add this payment» would take; else the
 *  one payment. In a split, what is added to cash comes out of what was handed over, and the rest pays the sale. */
export function pendingLeg(state: PendingState & { added: Added }): Leg | undefined {
  const plan = pendingPlan(state);
  if (!state.method || !plan) return undefined;
  const leg: Leg = { id: 'pending', method: state.method, ...plan, added: state.added };
  if (!state.splitting || !needsTendered(state.method)) return leg;
  if (state.typed === 0) return { ...leg, tendered: owedBy(leg) };
  const partial = state.typed < state.remaining && state.typed > state.added.amount;
  return partial ? { ...leg, amount: state.typed - state.added.amount } : leg;
}

/** What the row over the keypad shows: what was typed, or, in a split with nothing typed, all that is left (in cash,
 *  with what is added to it), which is what «Add this payment» takes then. Typing replaces it, because the keypad
 *  itself holds nothing. */
export function keypadAmount(typed: number, left: number, splitting: boolean): number {
  return splitting && typed === 0 ? left : typed;
}

/** What a leg charges on top of what it pays of the sale. */
export function addedTo(leg: Pick<Leg, 'added'>): number {
  return leg.added?.amount ?? 0;
}

/** What a leg charges: what it pays of the sale and what is added to it. */
function owedBy(leg: Pick<Leg, 'amount' | 'added'>): number {
  return leg.amount + addedTo(leg);
}

/** The change of the legs, net of what is added to them: it comes out of cash only and is never shared out. */
export function changeDue(legs: readonly Leg[]): number {
  return legs.reduce((sum, leg) => sum + (needsTendered(leg.method) ? Math.max(0, leg.tendered - owedBy(leg)) : 0), 0);
}

/** Whether the cash handed over does not cover what a leg pays and what is added to it. */
export function legShort(leg: Pick<Leg, 'method' | 'amount' | 'tendered' | 'added'>): boolean {
  return needsTendered(leg.method) && leg.tendered < owedBy(leg);
}

/** What is added to a payment, on top of it and named; nothing when nothing is. */
function extraOf(added: Added | undefined): Pick<PaymentIn, 'extra' | 'extra_label'> {
  return added && added.amount > 0 ? { extra: added.amount, extra_label: added.label } : {};
}

export interface PaymentsState {
  /** The server's total of this charge. */
  total: number;
  method: TenderMethod | undefined;
  /** What the keypad holds, in cents. */
  typed: number;
  splitting: boolean;
  legs: readonly Leg[];
  /** What the steps add to the one payment of a charge that is not split. */
  added?: Added;
}

/** The `payments` of the charge, each with what the steps add to it. One method: cash sends what was handed over and the
 *  server works out the amount (its own total); any other, just the method. Split: one payment per leg with its amount. */
export function paymentsIn(state: PaymentsState): PaymentIn[] {
  if (state.total <= 0) return [];
  if (state.splitting || state.legs.length) {
    return state.legs.map((leg) => ({
      method_id: leg.method.id,
      amount: leg.amount,
      ...(needsTendered(leg.method) && leg.tendered > leg.amount ? { tendered: leg.tendered } : {}),
      ...extraOf(leg.added),
    }));
  }
  if (!state.method) return [];
  const tendered = needsTendered(state.method) ? { tendered: state.typed } : {};
  return [{ method_id: state.method.id, ...tendered, ...extraOf(state.added) }];
}
