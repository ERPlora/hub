// What a table's phone had in its basket when it sent each order, kept in the tab's session storage by the order's id
// (ONLINE_ORDER-F19): cancelling the order takes it back, once, to put it in the basket again.
import { beforeEach, describe, expect, it } from 'vitest';

import { type BasketLine, PORTION } from './basket';
import { MAX_BASKETS, sentBaskets } from './sent-baskets';

const COLA: BasketLine = {
  key: 3,
  kind: 'dish',
  ref: 'cola',
  name: 'Cola',
  price: 250,
  picks: [],
  quantity: 2,
  notes: 'Cold',
  unit: PORTION.unit,
  ratio: PORTION.price_ratio,
};

beforeEach(() => sessionStorage.clear());

describe('sent baskets', () => {
  it('gives back what an order had, only once', () => {
    const baskets = sentBaskets(sessionStorage, 'code');
    baskets.keep('o1', [COLA]);
    expect(sentBaskets(sessionStorage, 'code').take('o1')).toEqual([COLA]);
    expect(baskets.take('o1')).toEqual([]);
  });

  it('keeps each order apart, each table apart, and nothing for one it does not know', () => {
    const baskets = sentBaskets(sessionStorage, 'code');
    baskets.keep('o1', [COLA]);
    baskets.keep('o2', [{ ...COLA, name: 'Water' }]);
    expect(sentBaskets(sessionStorage, 'other').take('o1')).toEqual([]);
    expect(baskets.take('o2').map((line) => line.name)).toEqual(['Water']);
    expect(baskets.take('o9')).toEqual([]);
    expect(baskets.take('o1').map((line) => line.name)).toEqual(['Cola']);
  });

  it('forgets the oldest past the most it keeps, and all of them when asked', () => {
    const baskets = sentBaskets(sessionStorage, 'code');
    for (let index = 0; index <= MAX_BASKETS; index += 1) baskets.keep(`o${index}`, [COLA]);
    expect(baskets.take('o0')).toEqual([]);
    expect(baskets.take(`o${MAX_BASKETS}`)).toHaveLength(1);
    baskets.forget();
    expect(baskets.take('o1')).toEqual([]);
  });

  it('reads nothing from what it cannot understand', () => {
    const baskets = sentBaskets(sessionStorage, 'code');
    sessionStorage.setItem('online_order.basket.code', 'not json');
    expect(baskets.take('o1')).toEqual([]);
    sessionStorage.setItem('online_order.basket.code', JSON.stringify({ o1: 'not lines' }));
    expect(baskets.take('o1')).toEqual([]);
  });
});
