import { describe, expect, it } from 'vitest';

import { PAYMENT_STATUSES, settles, statusTone } from './payments';

describe('the statuses of an online payment', () => {
  it('lists every status the list filters by, in the order the manual names them', () => {
    expect(PAYMENT_STATUSES).toEqual(['unconfirmed', 'paid', 'not_paid', 'refund_pending', 'refunded', 'partly_refunded', 'test']);
  });

  it.each([
    ['unconfirmed', 'warning'],
    ['paid', 'success'],
    ['not_paid', 'neutral'],
    ['refund_pending', 'danger'],
    ['refunded', 'info'],
    ['partly_refunded', 'info'],
    ['test', 'neutral'],
  ] as const)('paints %s as %s', (status, tone) => {
    expect(statusTone(status)).toBe(tone);
  });
});

describe('a refund a person settles', () => {
  it.each([
    ['failed', true],
    ['pending', true],
    ['sending', true],
    ['done', false],
  ] as const)('%s: %s', (status, expected) => {
    expect(settles({ status })).toBe(expected);
  });
});
