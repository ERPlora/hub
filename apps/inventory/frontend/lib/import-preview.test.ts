// How «Check the import» shows a cell of the file (WORKBOOK INVENTORY-F09).
import { describe, expect, it } from 'vitest';

import { previewCell } from './import-preview';

const row = (value: string, number?: boolean) => ({ line: 2, values: [value], ...(number === undefined ? {} : { numbers: [number] }) });

describe('previewCell', () => {
  it.each(['price', 'cost', 'stock', 'low_stock_threshold'] as const)('the figure of %s, with the mark of the language', (field) => {
    expect(previewCell(row('6.5', true), { index: 0, field }, 'es')).toBe('6,5');
    expect(previewCell(row('-6.50'), { index: 0, field }, 'es')).toBe('-6,50');
    expect(previewCell(row('6.5', true), { index: 0, field }, 'en')).toBe('6.5');
  });

  it.each(['price', 'cost', 'stock', 'low_stock_threshold'] as const)('a figure of %s written with the thousands of the language, as written: «1.000» reads two ways', (field) => {
    expect(previewCell(row('1.000'), { index: 0, field }, 'es')).toBe('1.000');
    expect(previewCell(row('1.000', false), { index: 0, field }, 'es')).toBe('1.000');
    // An Excel's own number has no thousands: 1.125 is one and a bit.
    expect(previewCell(row('1.125', true), { index: 0, field }, 'es')).toBe('1,125');
  });

  it.each(['name', 'sku', 'ean13', 'description'] as const)('%s, as it will be saved', (field) => {
    expect(previewCell(row('6.5', true), { index: 0, field }, 'es')).toBe('6.5');
  });

  it('a column not imported: only a number of an Excel is a figure', () => {
    expect(previewCell(row('6.5', true), { index: 0, field: '' }, 'es')).toBe('6,5');
    expect(previewCell(row('6.5', false), { index: 0, field: '' }, 'es')).toBe('6.5');
    expect(previewCell(row('6.5'), { index: 0, field: '' }, 'es')).toBe('6.5');
  });

  it('what is no plain figure, as the file writes it', () => {
    for (const text of ['1.234,56', '6,5', '6.5 €', 'abc', '']) expect(previewCell(row(text), { index: 0, field: 'price' }, 'es')).toBe(text);
  });
});
