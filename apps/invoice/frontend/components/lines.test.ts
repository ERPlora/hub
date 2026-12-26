// The lines of a manual invoice as the form keeps them (what is typed) and as `invoice.invoice.create`
// takes them: the quantity as a decimal with a dot, the price (VAT not included) in cents, the VAT %.
// A line is ready with a description, a quantity above zero, a price and a rate; a price that is not an amount
// is said with its line number before anything is sent.
import { describe, expect, it } from 'vitest';

import { blankItem, blankLine, type DraftLine, edited, linePayload, linesReady, unreadablePrice } from './lines';

const line = (over: Partial<DraftLine> = {}): DraftLine => ({ ...blankLine(1, '21'), description: 'Course', price: '12,50', ...over });

describe('manual invoice lines', () => {
  it('a blank line is one unit at the rate it is given (the territory’s general one), with nothing written', () => {
    expect(blankLine(3, '7')).toEqual({ uid: 3, kind: 'item', description: '', quantity: '1', price: '', taxRate: '7' });
    expect(blankLine(3)).toEqual({ uid: 3, kind: 'item', description: '', quantity: '1', price: '', taxRate: '' });
  });

  it('an item with neither a description nor a price is blank, whatever its quantity and rate', () => {
    expect(blankItem(blankLine(1, '21'))).toBe(true);
    expect(blankItem(line({ description: ' ', price: ' ', quantity: '3' }))).toBe(true);
    expect(blankItem(line({ description: '', price: '10' }))).toBe(false);
    expect(blankItem(line({ price: '' }))).toBe(false);
    expect(blankItem({ uid: 2, kind: 'section', description: '', quantity: '', price: '', taxRate: '' })).toBe(false);
  });

  it('is ready with a description, a quantity above zero, a price and a rate', () => {
    expect(linesReady([line()], 'es')).toBe(true);
    expect(linesReady([line({ description: ' ' })], 'es')).toBe(false);
    expect(linesReady([line({ quantity: '0' })], 'es')).toBe(false);
    expect(linesReady([line({ quantity: 'x' })], 'es')).toBe(false);
    expect(linesReady([line({ price: '' })], 'es')).toBe(false);
    expect(linesReady([line({ taxRate: ' ' })], 'es')).toBe(false);
    expect(linesReady([], 'es')).toBe(false);
  });

  it('travels with the quantity as a dotted decimal, the price in cents and the rate', () => {
    expect(linePayload(line({ quantity: '1,5', taxRate: '10' }), 'es')).toEqual({ description: 'Course', quantity: '1.5', unit_price: 1250, tax_rate: '10' });
  });

  it('sends a quantity with its thousands grouped, and is not ready with one that reads two ways', () => {
    expect(linePayload(line({ quantity: '1.250,5' }), 'es')).toMatchObject({ quantity: '1250.5' });
    expect(linesReady([line({ quantity: '1.250,5' })], 'es')).toBe(true);
    expect(linesReady([line({ quantity: '2.500' })], 'es')).toBe(false);
    expect(linesReady([line({ quantity: '2.500' })], 'en')).toBe(true);
  });

  it('an item of a quote’s invoice names the quote’s item it invoices; a section or a note never does', () => {
    expect(linePayload(line({ source: 2 }), 'es')).toEqual({ description: 'Course', quantity: '1', unit_price: 1250, tax_rate: '21', quote_position: 2 });
    expect(linePayload(line({ kind: 'section', source: 2 }), 'es')).toEqual({ kind: 'section', description: 'Course' });
  });

  it('names the first line whose price is not an amount', () => {
    expect(unreadablePrice([line(), line({ price: '12,3456' }), line({ price: 'abc' })])).toBe(2);
    expect(unreadablePrice([line()])).toBeNull();
  });

  it('reads each price in the business’s money: its symbol is no part of it, and its own decimals (flow business-currency)', () => {
    const PLN = { currency: 'PLN', decimals: 2 };
    const JPY = { currency: 'JPY', decimals: 0 };
    expect(unreadablePrice([line({ price: '12,50 zł' })], PLN)).toBeNull();
    expect(linePayload(line({ price: '12,50 zł' }), 'es', PLN).unit_price).toBe(1250);
    expect(unreadablePrice([line({ price: '1.234' })], JPY)).toBeNull();
    expect(linePayload(line({ price: '1.234' }), 'es', JPY).unit_price).toBe(1234);
    expect(unreadablePrice([line(), line({ price: '12,50 zł' })])).toBe(2);
  });

  it('reads a price with its thousands grouped, and names the one that reads two ways (hub#4234)', () => {
    const EUR = { currency: 'EUR', decimals: 2 };
    expect(unreadablePrice([line({ price: '1.234,50' }), line({ price: '1,234.50' })], EUR)).toBeNull();
    expect(linePayload(line({ price: '1.234,50' }), 'es', EUR).unit_price).toBe(123450);
    expect(unreadablePrice([line(), line({ price: '1.250' })], EUR)).toBe(2);
  });

  describe('an item taken from the catalog', () => {
    const taken = line({ productId: 'p1', taxCategoryKey: 'product.generic' });

    it('travels with its product or its service and the tax category its rate comes from', () => {
      expect(linePayload(taken, 'es')).toEqual({
        description: 'Course',
        quantity: '1',
        unit_price: 1250,
        tax_rate: '21',
        tax_category_key: 'product.generic',
        product_id: 'p1',
      });
      expect(linePayload(line({ serviceId: 's1', source: 2 }), 'es')).toEqual({
        description: 'Course',
        quantity: '1',
        unit_price: 1250,
        tax_rate: '21',
        service_id: 's1',
        quote_position: 2,
      });
    });

    it('keeps its tax category while its rate stays, and loses it once another rate is typed', () => {
      expect(edited(taken, 'description', 'Course for two')).toEqual({ ...taken, description: 'Course for two' });
      expect(edited(taken, 'taxRate', '21')).toEqual(taken);
      const retyped = edited({ ...taken, surchargeRate: '5.20' }, 'taxRate', '10');
      expect(retyped).toEqual({ ...taken, taxRate: '10', taxCategoryKey: undefined, surchargeRate: undefined });
      expect(linePayload(retyped, 'es')).toEqual({ description: 'Course', quantity: '1', unit_price: 1250, tax_rate: '10', product_id: 'p1' });
    });
  });

  describe('a section or a note', () => {
    const section = line({ kind: 'section', description: 'Kitchen', quantity: '', price: '', taxRate: '' });
    const note = line({ kind: 'note', description: 'Tiles apart', quantity: '', price: '', taxRate: '' });

    it('is ready with its description alone', () => {
      expect(linesReady([section, line(), note], 'es')).toBe(true);
      expect(linesReady([{ ...section, description: ' ' }, line()], 'es')).toBe(false);
      expect(linesReady([{ ...note, description: '' }, line()], 'es')).toBe(false);
    });

    it('travels as its kind and its description, without figures', () => {
      expect(linePayload(section, 'es')).toEqual({ kind: 'section', description: 'Kitchen' });
      expect(linePayload({ ...note, description: ' Tiles apart ' }, 'es')).toEqual({ kind: 'note', description: 'Tiles apart' });
    });

    it('has no price to read', () => {
      expect(unreadablePrice([section, note, line()])).toBeNull();
      expect(unreadablePrice([section, line({ price: 'abc' })])).toBe(2);
    });
  });
});
