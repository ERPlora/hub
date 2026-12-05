import type { PaymentRefundOut, PaymentStatus } from '../operations/payments';

export type Tone = 'success' | 'info' | 'warning' | 'danger' | 'neutral';
export type Decision = 'mark-paid' | 'mark-not-paid';
export type Settlement = 'retry' | 'mark-done';

export const PAYMENT_STATUSES: readonly PaymentStatus[] = [
  'unconfirmed',
  'paid',
  'not_paid',
  'refund_pending',
  'refunded',
  'partly_refunded',
  'test',
];

const TONES: Record<PaymentStatus, Tone> = {
  unconfirmed: 'warning',
  paid: 'success',
  not_paid: 'neutral',
  refund_pending: 'danger',
  refunded: 'info',
  partly_refunded: 'info',
  test: 'neutral',
};

export const statusTone = (status: PaymentStatus): Tone => TONES[status];

/** Every refund Redsys has not made is offered to a person: the server refuses one still on its way. */
export const settles = (refund: Pick<PaymentRefundOut, 'status'>): boolean => refund.status !== 'done';
