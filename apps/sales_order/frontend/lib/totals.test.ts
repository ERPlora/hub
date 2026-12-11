import { describe, expect, it } from 'vitest';

import { lineAmount, lineKilos, netPrice, readKilos, totals, type DraftLine } from './totals';

const beer = (more: Partial<DraftLine> = {}): DraftLine => ({ boxes: 10, price: 1596, taxRate: '21.00', discount: '0', weighed: false, boxWeight: null, kilos: null, ...more });
const loin = (more: Partial<DraftLine> = {}): DraftLine => ({ boxes: 2, price: 810, taxRate: '10.00', discount: '0', weighed: true, boxWeight: '5.000', kilos: null, ...more });

describe('what an order adds up to (as the server and the invoice close it)', () => {
  it('takes the discount off the price, rounded half up', () => {
    expect([netPrice(1596, '0'), netPrice(1596, '5'), netPrice(1595, '10'), netPrice(999, '100')]).toEqual([1596, 1516, 1436, 0]);
  });

  it('counts boxes, or the kilos of a line sold by weight', () => {
    expect(lineKilos(loin())).toBe(10);
    expect(lineKilos(loin({ kilos: '10.35' }))).toBe(10.35);
    expect(lineKilos(loin({ boxWeight: null }))).toBe(2);
    expect([lineAmount(beer()), lineAmount(beer({ discount: '5' })), lineAmount(loin({ kilos: '10.35' }))]).toEqual([15960, 15160, 8384]);
  });

  it('closes the VAT once per rate, the highest first', () => {
    const figures = totals([beer(), loin({ kilos: '10.35' }), beer({ price: 1368, boxes: 4 })]);
    expect(figures.rates).toEqual([
      { rate: '21.00', base: 21432, tax: 4501, estimated: false },
      { rate: '10.00', base: 8384, tax: 838, estimated: false },
    ]);
    expect([figures.base, figures.tax, figures.total, figures.estimated, figures.toWeigh]).toEqual([29816, 5339, 35155, false, 0]);
  });

  it('is an estimate while a line sold by weight waits for its kilos', () => {
    const figures = totals([beer(), loin()]);
    expect([figures.rates.map((rate) => rate.estimated), figures.estimated, figures.toWeigh]).toEqual([[false, true], true, 1]);
  });

  it('adds up to nothing without lines', () => {
    expect(totals([])).toEqual({ rates: [], base: 0, tax: 0, total: 0, estimated: false, toWeigh: 0 });
  });

  it('reads the kilos typed with a comma or a point, above zero and with up to three decimals', () => {
    expect([readKilos('10,35'), readKilos(' 10.35 '), readKilos('7')]).toEqual(['10.35', '10.35', '7']);
    expect([readKilos(''), readKilos('0'), readKilos('1,2345'), readKilos('diez'), readKilos('-2')]).toEqual([null, null, null, null, null]);
  });
});
