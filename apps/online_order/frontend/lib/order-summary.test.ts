// What an order asks for, on one line: each line with how many, what goes with it and its note, as the staff's list of
// orders and the customer's own orders both say it.
import { describe, expect, it } from 'vitest';

import { orderSummary } from './order-summary';

describe('orderSummary', () => {
  it('says each line with how many, what goes with it and its note', () => {
    expect(
      orderSummary([
        { name: 'Croquettes', quantity: 2, picks: ['Aioli'], notes: 'No salt' },
        { name: 'Menu of the day', quantity: 1, picks: ['Lentils', '2× Hake'], notes: '' },
      ]),
    ).toBe('2× Croquettes (Aioli) «No salt» · 1× Menu of the day (Lentils, 2× Hake)');
  });

  it('says a line with nothing more as its name and how many', () => {
    expect(orderSummary([{ name: 'Cola', quantity: 3, picks: [], notes: '' }])).toBe('3× Cola');
  });
});
