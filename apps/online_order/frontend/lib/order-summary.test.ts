// What an order asks for, on one line: each line with how many (a weight with its unit), what goes with it and its
// note, as the staff's list of orders and the customer's own orders both say it.
import { describe, expect, it } from 'vitest';

import { orderSummary } from './order-summary';

describe('orderSummary', () => {
  it('says each line with how many, what goes with it and its note', () => {
    expect(
      orderSummary([
        { name: 'Croquettes', quantity: '2.000', unit: 'ud', picks: ['Aioli'], notes: 'No salt' },
        { name: 'Menu of the day', quantity: '1.000', unit: 'ud', picks: ['Lentils', '2× Hake'], notes: '' },
      ], 'en'),
    ).toBe('2× Croquettes (Aioli) «No salt» · 1× Menu of the day (Lentils, 2× Hake)');
  });

  it('says a line with nothing more as its name and how many', () => {
    expect(orderSummary([{ name: 'Cola', quantity: '3.000', unit: 'ud', picks: [], notes: '' }], 'en')).toBe('3× Cola');
  });

  it('says a weighed line with its weight and unit, in the reader’s language', () => {
    expect(orderSummary([{ name: 'Prawns', quantity: '0.750', unit: 'kg', picks: [], notes: '' }], 'es')).toBe(
      '0,75 kg Prawns',
    );
  });
});
