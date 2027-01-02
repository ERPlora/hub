// What the charge sheet and the steps other apps add to it tell each other (SALE-F39; the tip of Tips is one). A step
// is a component of its app, named by `sale.checkout.steps` and mounted between the amount and the tenders, that Sales
// knows only by this contract: it gets the payment being taken (the charge's, or the leg of a split being typed: its
// part of the sale, what its discounts took off it, its payment method and what cash was handed over for it), which
// payment of the charge that is, who serves the check and whether the sale is already charged (`locked`); it says what it
// adds to that payment (`update:added`) and, once it has what it shows (its first answer, or its error), `ready`: until
// then the sheet keeps it hidden and its tenders wait, so neither moves when it comes. Another payment starts the step
// again. Once the sale is charged it records its own part of each payment (`afterCharge`, with the charge's attempt key,
// so a retry records it once). What it adds is charged with the sale on its payment but kept apart from it: never its
// price, never taxed.
import type { SaleOut } from '../../../../../frontend/generated/operation-types/sale';
import type { ChargeBlock } from './blocks';
import type { TenderMethod } from './tender';

export interface StepProps {
  /** The part of the sale the payment being taken covers, in cents, before what the steps add comes out of its cash. */
  total: number;
  /** What its discounts took off it, in cents. */
  discount: number;
  method: TenderMethod;
  /** What cash was handed over for it, in cents; 0 with a method that charges the exact amount. */
  tendered: number;
  /** Which payment of the charge it is, from 1; another one starts the step again. */
  payment: number;
  /** Who serves the check, whose the sale is (SALE-F16); `null`: whoever holds the session. */
  staffId: string | null;
  /** The sale is charged: nothing changes any more. */
  locked: boolean;
}

/** What a step adds: in cents, its name on the paper (`extra_label`) and, when it cannot be charged yet, why; added up
 *  for a payment, what each step put in it, by the step's key. */
export interface Added {
  amount: number;
  label: string;
  issue: string;
  parts?: Readonly<Record<string, number>>;
}

export const NOTHING_ADDED: Added = Object.freeze({ amount: 0, label: '', issue: '' });

/** What one step added to one payment of the charged sale. */
export interface StepPart {
  position: number;
  method_id: string;
  amount: number;
}

/** What a step's component exposes: recording its parts of a charged sale; it throws with its own words. */
export interface StepHandle {
  afterCharge: (sale: SaleOut, attemptKey: string, parts: readonly StepPart[]) => Promise<void>;
}

/** What all the steps add together, named by those that add something, with each one's part by its key. */
export function allAdded(each: readonly (readonly [string, Added])[]): Added {
  const adding = each.filter(([, added]) => added.amount > 0);
  return {
    amount: adding.reduce((sum, [, added]) => sum + added.amount, 0),
    label: adding.map(([, added]) => added.label).join(', '),
    issue: each.find(([, added]) => added.issue)?.[1].issue ?? '',
    parts: Object.fromEntries(adding.map(([key, added]) => [key, added.amount])),
  };
}

/** What the steps add to several payments of a charge, added up and named once by those that add something. */
export function addedAcross(each: readonly (Added | undefined)[]): Added {
  const adding = each.filter((added): added is Added => !!added && added.amount > 0);
  const names = new Set(adding.flatMap((added) => added.label.split(', ')));
  return { amount: adding.reduce((sum, added) => sum + added.amount, 0), label: [...names].join(', '), issue: '' };
}

/** What the step `key` added to each payment of the sale, sent in the order of their positions with what was added to
 *  each (`charged`); the payments it added nothing to are left out. */
export function partsOf(key: string, payments: readonly Omit<StepPart, 'amount'>[], charged: readonly Added[]): StepPart[] {
  return [...payments]
    .sort((a, b) => a.position - b.position)
    .map((payment, index) => ({ position: payment.position, method_id: payment.method_id, amount: charged[index]?.parts?.[key] ?? 0 }))
    .filter((part) => part.amount > 0);
}

/** A step that cannot be charged as it stands (an amount that does not read) stops the charge with its words. */
export function stepBlock(added: Added): ChargeBlock | null {
  return added.issue ? { kind: 'step', message: added.issue } : null;
}
