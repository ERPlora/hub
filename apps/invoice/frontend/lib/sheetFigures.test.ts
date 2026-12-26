import { describe, expect, it } from 'vitest';

import TOTALS from '../../tests/sheet_totals.json';
import type { DraftLine } from '../components/lines';
import { rateOf, sheetFigures, taxAt } from './sheetFigures';

const EUR = { currency: 'EUR', decimals: 2 };
const item = (uid: number, quantity: string, price: string, taxRate = '21'): DraftLine => ({ uid, kind: 'item', description: `Item ${uid}`, quantity, price, taxRate });
const section = (uid: number): DraftLine => ({ uid, kind: 'section', description: `Section ${uid}`, quantity: '', price: '', taxRate: '' });
const note = (uid: number): DraftLine => ({ uid, kind: 'note', description: 'A note', quantity: '', price: '', taxRate: '' });

describe('sheetFigures', () => {
  it.each(TOTALS)('adds up the total the server keeps: $case', ({ rows, tax_rate: rate, surcharge_rate: surcharge, total }) => {
    const lines = rows.map((row, index) => ({
      ...item(index + 1, row.quantity, String(row.unit_price / 100), rate),
      ...(row.from_category ? { taxCategoryKey: 'product.generic', surchargeRate: surcharge } : {}),
    }));
    expect(sheetFigures(lines, EUR, 'en').total).toBe(total);
  });

  it('says the surcharge of a rate apart from its tax, and the same rate without it on its own', () => {
    const figures = sheetFigures([{ ...item(1, '2', '10'), surchargeRate: '5.20' }, item(2, '1', '10')], EUR, 'es');
    expect(figures.rates).toEqual([
      { rate: '21', base: 2000, tax: 420, surchargeRate: '5.2', surcharge: 104 },
      { rate: '21', base: 1000, tax: 210 },
    ]);
    expect([figures.base, figures.tax, figures.total]).toEqual([3000, 734, 3734]);
  });

  it('adds each item up and closes the tax of each rate once over the sum of its bases, as the server does', () => {
    const figures = sheetFigures([item(1, '1', '0,05'), item(2, '1', '0,05'), item(3, '2', '10', '10')], EUR, 'es');
    // 5 + 5 cents at 21 %: 2.1 → 2 cents once, not 1 + 1; 20.00 at 10 %: 2.00.
    expect(figures.rates).toEqual([
      { rate: '21', base: 10, tax: 2 },
      { rate: '10', base: 2000, tax: 200 },
    ]);
    expect([figures.base, figures.tax, figures.total]).toEqual([2010, 202, 2212]);
  });

  it('counts a price written with its thousands grouped (hub#4234)', () => {
    const figures = sheetFigures([item(1, '2', '1.234,50'), item(2, '1', '1,000.00 €')], EUR, 'es');
    expect([figures.bases.get(1), figures.bases.get(2), figures.base]).toEqual([246900, 100000, 346900]);
  });

  it('counts a quantity with its thousands grouped, and nothing of one that reads two ways', () => {
    const figures = sheetFigures([item(1, '1.250,5', '0,08'), item(2, '2.500', '0,09')], EUR, 'es');
    expect([...figures.bases]).toEqual([[1, 10004]]);
    expect(figures.base).toBe(10004);
  });

  it('rounds a base half up, from the quantity with its three decimals', () => {
    expect(sheetFigures([item(1, '1,005', '1', '0')], EUR, 'es').base).toBe(101);
    expect(sheetFigures([item(1, '0.333', '0,10', '0')], EUR, 'es').base).toBe(3);
  });

  it('gives each section the sum of the bases of its items, down to the next section', () => {
    const figures = sheetFigures([section(1), item(2, '4', '45'), note(3), item(4, '2', '45'), section(5), item(6, '1', '10')], EUR, 'es');
    expect(figures.subtotals.get(1)).toBe(27000);
    expect(figures.subtotals.get(5)).toBe(1000);
    expect(figures.bases.get(4)).toBe(9000);
    expect(figures.base).toBe(28000);
  });

  it('leaves out what is still being typed, and the sections and notes, which carry no money', () => {
    const figures = sheetFigures([item(1, '', '10'), item(2, '1', 'ten'), item(3, '1', '10', ''), note(4), item(5, '1', '10')], EUR, 'es');
    expect(figures.base).toBe(1000);
    expect(figures.bases.has(1)).toBe(false);
    expect(figures.rates).toEqual([{ rate: '21', base: 1000, tax: 210 }]);
  });

  it('reads nothing while the business money is not known', () => {
    expect(sheetFigures([item(1, '1', '10')], undefined, 'es')).toMatchObject({ base: 0, tax: 0, total: 0, rates: [] });
  });

  it('reads prices in the business money, with its own decimals', () => {
    expect(sheetFigures([item(1, '3', '1200', '10')], { currency: 'JPY', decimals: 0 }, 'es')).toMatchObject({ base: 3600, tax: 360, total: 3960 });
  });
});

describe('the tax of a base at a rate', () => {
  it('reads a rate as typed, in hundredths of a percent', () => {
    expect(['21', '21.00', '5,5', '0'].map(rateOf)).toEqual([2100, 2100, 550, 0]);
    expect(['', 'abc', '-1', '10.555'].map(rateOf)).toEqual([undefined, undefined, undefined, undefined]);
  });

  it('rounds the tax half up, as the server closes it', () => {
    expect(taxAt(967, 2100)).toBe(203);
    expect(taxAt(50, 2100)).toBe(11);
    expect(taxAt(1000, 550)).toBe(55);
    expect(taxAt(967, 0)).toBe(0);
  });
});
