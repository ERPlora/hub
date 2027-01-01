// Why the charge sheet cannot charge yet, one reason at a time, in the old screen's order:
// the customer the business requires, the invoice recipient (complete, its tax
// ID checking and, abroad, its kind of document: `sale.invoice_recipient_incomplete`, 422 on
// `customer_tax_id` / `customer_id_type`), cash over the
// legal limit, what a split has left, cash with nothing tendered, cash short. Every one of them is also
// refused by the server (`sale.customer_required`, `sale.invoice_recipient_incomplete`,
// `sale.cash_limit_exceeded`, `sale.payments_do_not_match_total`, `sale.insufficient_tendered`): the
// screen only says it before the tap. The button stays tappable and answers with the reason.
import type { SaleOut } from '../../../../../frontend/generated/operation-types/sale';
import { cashOverLimit, isCash } from './methods';
import type { RecipientIssue } from './taxId';
import { type Leg, needsTendered, remainingCents, type TenderMethod } from './tender';

export type ChargeBlock =
  | { kind: 'customerRequired' }
  | { kind: 'recipient' }
  | { kind: RecipientIssue }
  | { kind: 'cashLimit'; limit: number }
  | { kind: 'remaining'; amount: number }
  | { kind: 'tenderedMissing' }
  /** With `added`, short of what the steps add as well, in words («+ €0.50 tip»). */
  | { kind: 'tenderedShort'; added?: string }
  /** A step another app adds to the charge cannot be charged as it stands: its own words (lib/checkout/steps.ts). */
  | { kind: 'step'; message: string };

export interface BlockState {
  /** The till settings' «Require a customer on every sale». */
  requireCustomer: boolean;
  hasCustomer: boolean;
  documentType: SaleOut['document_type'];
  recipientComplete: boolean;
  /** What is wrong with the recipient's tax ID (`recipientIssue`); none when nothing. */
  recipientIssue?: RecipientIssue | null;
  /** The server's total of this charge. */
  total: number;
  /** What the cash limit looks at: the whole operation (`operation_total`); `total` without it. */
  operationTotal?: number;
  cashLimit: number | null;
  method: TenderMethod | undefined;
  /** What the keypad holds, in cents. */
  typed: number;
  splitting: boolean;
  legs: readonly Leg[];
}

/** The reasons the keypad's keys change, and so the ones written over the keypad; the others go in the foot. */
export function tenderReason(block: ChargeBlock | null): 'tenderedMissing' | 'tenderedShort' | null {
  return block?.kind === 'tenderedMissing' || block?.kind === 'tenderedShort' ? block.kind : null;
}

/** The first reason this charge cannot go through as it stands; `null` when it can. */
export function chargeBlock(state: BlockState): ChargeBlock | null {
  if (state.requireCustomer && !state.hasCustomer) return { kind: 'customerRequired' };
  if (state.documentType === 'invoice' && !state.recipientComplete) return { kind: 'recipient' };
  if (state.documentType === 'invoice' && state.recipientIssue) return { kind: state.recipientIssue };
  const split = state.splitting || state.legs.length > 0;
  if (cashOverLimit(state.cashLimit, state.operationTotal ?? state.total)) {
    const cashLeg = state.legs.some((leg) => isCash(leg.method));
    if (cashLeg || (!split && isCash(state.method))) return { kind: 'cashLimit', limit: state.cashLimit as number };
  }
  if (split) {
    const remaining = remainingCents(state.total, state.legs);
    return remaining > 0 ? { kind: 'remaining', amount: remaining } : null;
  }
  if (needsTendered(state.method) && state.total > 0) {
    if (state.typed === 0) return { kind: 'tenderedMissing' };
    if (state.typed < state.total) return { kind: 'tenderedShort' };
  }
  return null;
}

/** Cash short of the sale and of what the steps add to its payment says what they add (`added`, in words; TIP-F04): over
 *  one payment when what was handed over does not cover both, and, splitting, when the leg being typed is `short`. */
export function shortOfAdded(block: ChargeBlock | null, short: boolean, added: string): ChargeBlock | null {
  const tender = block?.kind === 'tenderedShort' || (short && block?.kind === 'remaining');
  return tender && added ? { kind: 'tenderedShort', added } : block;
}
