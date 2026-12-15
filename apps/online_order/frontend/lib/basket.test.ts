// The basket of a table's page (ONLINE_ORDER-F04): the lines a customer adds, their total as the menu shows it, and
// what the order sends, which names everything by its id and never a price.
import { describe, expect, it } from 'vitest';

import { addLine, basketCount, basketTotal, type BasketLine, lineAmount, setQuantity, toSend } from './basket';

const AIOLI = { id: 'o1', name: 'Aioli', price_delta: 50 };
const HAKE = { id: 'c2', name: 'Hake', price_delta: 200 };
const LENTILS = { id: 'c1', name: 'Lentils', price_delta: 0 };

function croquettes(quantity = 2): Omit<BasketLine, 'key'> {
  return {
    kind: 'dish',
    ref: 'p1',
    name: 'Croquettes',
    price: 750,
    picks: [AIOLI, AIOLI],
    quantity,
    notes: 'No salt',
    unit: 'ud',
    ratio: [1, 1],
  };
}

/** Prawns at 32,00 € the kilo: `quantity` kilos, or another price for another quantity (`ratio` of it in a kilo). */
function prawns(quantity: number, more: Partial<BasketLine> = {}): Omit<BasketLine, 'key'> {
  return {
    kind: 'dish',
    ref: 'p9',
    name: 'Prawns',
    price: 3200,
    picks: [],
    quantity,
    notes: '',
    unit: 'kg',
    ratio: [1, 1],
    ...more,
  };
}

const menu: Omit<BasketLine, 'key'> = {
  kind: 'menu',
  ref: 'm1',
  name: 'Menu of the day',
  price: 1350,
  picks: [LENTILS, HAKE, HAKE],
  quantity: 1,
  notes: '',
  unit: 'ud',
  ratio: [1, 1],
};

describe('basket', () => {
  it('adds each line with a key of its own', () => {
    const lines = addLine(addLine([], croquettes()), menu);
    expect(lines.map((line) => line.key)).toEqual([1, 2]);
    expect(addLine(lines.slice(1), croquettes()).at(-1)!.key).toBe(3);
  });

  it('totals each line at its price plus what its picks add, times its quantity', () => {
    const lines = addLine(addLine([], croquettes(2)), menu);
    expect(basketTotal(lines)).toBe(2 * (750 + 50 + 50) + (1350 + 0 + 200 + 200));
  });

  it('prices a weight once to the nearest cent, as the server prices it', () => {
    // 0,532 kg × 32,00 € = 17,024 €; 0,533 kg = 17,056 €; ham at 6,50 € the 100 g is ten times that a kilo.
    expect(lineAmount(prawns(0.532))).toBe(1702);
    expect(lineAmount(prawns(0.533))).toBe(1706);
    expect(lineAmount(prawns(0.25, { price: 650, ratio: [10, 1] }))).toBe(1625);
    expect(basketTotal(addLine(addLine([], croquettes(2)), prawns(0.5)))).toBe(2 * (750 + 50 + 50) + 1600);
  });

  it('counts the portions of each line, and a weighed line as one', () => {
    expect(basketCount(addLine(addLine(addLine([], croquettes(3)), menu), prawns(0.5)))).toBe(5);
  });

  it('changes the quantity of a line, and takes it out at zero', () => {
    const lines = addLine(addLine([], croquettes(2)), menu);
    expect(setQuantity(lines, 1, 3).map((line) => line.quantity)).toEqual([3, 1]);
    expect(setQuantity(lines, 2, 0).map((line) => line.name)).toEqual(['Croquettes']);
  });

  it('sends a dish with its options and a set menu with its dishes counted, by their ids and without a price', () => {
    const sent = toSend(addLine(addLine([], croquettes(2)), menu));
    expect(sent).toEqual([
      { product_id: 'p1', option_ids: ['o1', 'o1'], quantity: 2, notes: 'No salt' },
      {
        combo_id: 'm1',
        choices: [
          { option_id: 'c1', quantity: 1 },
          { option_id: 'c2', quantity: 2 },
        ],
        quantity: 1,
        notes: '',
      },
    ]);
    expect(JSON.stringify(sent)).not.toMatch(/price/);
  });

  it('adds the options of each dish of a set menu once per pick of it, and sends them with the dish', () => {
    const rare = { id: 'r1', name: 'Rare', price_delta: 0 };
    const cheese = { id: 'x1', name: 'Cheese', price_delta: 100 };
    const hake = { ...HAKE, options: [rare, cheese] };
    const withOptions = { ...menu, picks: [LENTILS, hake, hake] };
    expect(lineAmount(withOptions)).toBe(1350 + 2 * (200 + 100));
    expect(toSend(addLine([], withOptions))[0]).toEqual({
      combo_id: 'm1',
      choices: [
        { option_id: 'c1', quantity: 1 },
        { option_id: 'c2', quantity: 2, option_ids: ['r1', 'x1'] },
      ],
      quantity: 1,
      notes: '',
    });
  });

  it('sends a weighed dish with the quantity typed, in its unit', () => {
    const sent = toSend(addLine([], prawns(0.532)));
    expect(sent).toEqual([{ product_id: 'p9', option_ids: [], quantity: 0.532, notes: '' }]);
  });
});
