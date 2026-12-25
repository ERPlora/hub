// What the server refuses of a line of the order comes back by the line's place in what was sent (`lines.1`); the sheet
// says it under that line by its key, which stays the same as other lines come and go.
import { ApiError } from '@erplora/ui/sdk';
import { describe, expect, it } from 'vitest';

import { type BasketLine, PORTION_UNIT } from './basket';
import { lineField, refusedLine } from './refused-line';

const line = (key: number, more: Partial<BasketLine> = {}): BasketLine => ({
  key,
  kind: 'dish',
  ref: `p${key}`,
  name: `Dish ${key}`,
  price: 100,
  picks: [],
  quantity: 1,
  notes: '',
  unit: PORTION_UNIT,
  ratio: [1, 1],
  ...more,
});
const gone = (name: string) => `${name} is gone`;
const GONE = 'This is no longer on the menu.';

describe('refusedLine', () => {
  it('puts the reason on the line sent in that place, by its key', () => {
    const error = new ApiError(409, 'online_order.not_on_menu', GONE, { 'lines.1': GONE });
    expect(refusedLine(error, [line(3), line(7)], gone)).toEqual({
      code: 'online_order.not_on_menu',
      message: GONE,
      fields: { [lineField(7)]: GONE },
    });
  });

  it('names the option that is gone, one of the dish or of a dish of the set menu', () => {
    const oat = { id: 'o-oat', name: 'Oat milk', price_delta: 30 };
    const inMenu = { id: 'c-coffee', name: 'Coffee', price_delta: 0, options: [oat] };
    for (const picks of [[oat], [inMenu]]) {
      const reason = 'This option is not offered with this product.';
      const error = new ApiError(409, 'modifier.option_not_offered', reason, {
        'lines.0': reason,
        'lines.0.option_ids': reason,
        'lines.0.option_ids.o-oat': reason,
      });
      const said = refusedLine(error, [line(1, { picks })], gone);
      expect([said?.message, said?.fields]).toEqual(['Oat milk is gone', { [lineField(1)]: 'Oat milk is gone' }]);
    }
  });

  it('is about no line when the refusal names none, or one that was not sent', () => {
    const fields: (Record<string, string> | undefined)[] = [undefined, { 'pickup.time': 'Too late' }, { 'lines.4': GONE }];
    for (const one of fields) expect(refusedLine(new ApiError(409, 'x', GONE, one), [line(1)], gone)).toBeNull();
  });
});
