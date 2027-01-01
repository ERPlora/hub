import { describe, expect, it } from 'vitest';

import { discountNote } from './discount';

const OFFER = { discount: '28.57', rule: 'Compra 2, llévate 1' };

describe('what a line of the order says of its discount (SALES_ORDER-F04, PRICING-F13)', () => {
  it('names the Price lists rule while the discount is its, and only the percent once one is typed', () => {
    expect(discountNote({ discount: '28.57', typed: false, offer: OFFER }, 'es')).toBe('−28,57\u00a0% · Compra 2, llévate 1');
    expect(discountNote({ discount: '5', typed: true, offer: OFFER }, 'es')).toBe('−5\u00a0%');
    expect(discountNote({ discount: '7.5', typed: true, offer: null }, 'en')).toBe('−7.5%');
  });

  it('says nothing without a discount, also a typed 0 over a rule', () => {
    expect(discountNote({ discount: '0', typed: false, offer: null }, 'es')).toBe('');
    expect(discountNote({ discount: '0', typed: true, offer: OFFER }, 'es')).toBe('');
  });
});
