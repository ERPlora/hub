import { describe, expect, it } from 'vitest';

import { lineAmount, lineKilos, netPrice, readKilos, totals, type DraftLine } from './totals';

const beer = (more: Partial<DraftLine> = {}): DraftLine => ({ boxes: 10, price: 1596, priceQuantity: '1.000', taxRate: '21.00', discount: '0', weighed: false, boxWeight: null, kilos: null, ...more });
const loin = (more: Partial<DraftLine> = {}): DraftLine => ({ boxes: 2, price: 810, priceQuantity: '1.000', taxRate: '10.00', discount: '0', weighed: true, boxWeight: '5.000', kilos: null, ...more });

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

  it('multiplies a price for more than one box once by the share of it the line takes, to the thousandth', () => {
    const screws = beer({ boxes: 250, price: 350, priceQuantity: '100.000' });
    const clips = beer({ boxes: 500, price: 3, priceQuantity: '100.000' });
    const egg = beer({ boxes: 1, price: 1234, priceQuantity: '12.000', taxRate: '10.00' });
    expect([lineAmount(screws), lineAmount(clips), lineAmount(egg), lineAmount(beer({ boxes: 250, price: 350, priceQuantity: '100.000', discount: '10' }))]).toEqual([875, 15, 102, 788]);
  });

  it('closes the VAT once per rate, the highest first', () => {
    const figures = totals([beer(), loin({ kilos: '10.35' }), beer({ price: 1368, boxes: 4 })]);
    expect(figures.rates).toEqual([
      { rate: '21.00', surchargeRate: '0', base: 21432, tax: 4501, surcharge: 0, estimated: false },
      { rate: '10.00', surchargeRate: '0', base: 8384, tax: 838, surcharge: 0, estimated: false },
    ]);
    expect([figures.base, figures.tax, figures.total, figures.estimated, figures.toWeigh]).toEqual([29816, 5339, 35155, false, 0]);
  });

  it('closes the equivalence surcharge apart from the VAT, on the same base, as the invoice closes it', () => {
    // 47,40 €: 21 % is 9,954 € and 5,2 % is 2,4648 €, each to the cent; a combined 26,2 % would give 12,42 €.
    const figures = totals([beer({ boxes: 20, price: 237, surchargeRate: '5.20' }), beer({ boxes: 1, price: 1000 })]);
    expect(figures.rates).toEqual([
      { rate: '21.00', surchargeRate: '5.20', base: 4740, tax: 995, surcharge: 246, estimated: false },
      { rate: '21.00', surchargeRate: '0', base: 1000, tax: 210, surcharge: 0, estimated: false },
    ]);
    expect([figures.base, figures.tax, figures.total]).toEqual([5740, 1451, 7191]);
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
