import { describe, expect, it } from 'vitest';

import type { ProductImportField } from './import-mapping';
import { productCells } from './import-figures';

const MAPPING: (ProductImportField | '')[] = ['sku', 'stock', 'low_stock_threshold', ''];
const row = (values: string[], numbers?: boolean[]) => ({ line: 2, values, ...(numbers ? { numbers } : {}) });

describe('productCells: the cells of a file row by their field, its quantities as the server reads them', () => {
  it('reads a stock and a threshold written in the Hub’s language, its sign kept, and leaves the other cells as written', () => {
    expect(productCells(row(['A-1', '1.250,5', '0,5', 'x']), MAPPING, 'es')).toEqual({ cells: { sku: 'A-1', stock: '1250.5', low_stock_threshold: '0.5' } });
    expect(productCells(row(['A-1', '-1.250,5', '1,250.5', '']), MAPPING, 'en').cells).toEqual({ sku: 'A-1', stock: '-1250.5', low_stock_threshold: '1250.5' });
    expect(productCells(row(['A-1', '-3', '', '']), MAPPING, 'es').cells).toEqual({ sku: 'A-1', stock: '-3', low_stock_threshold: '' });
  });

  it('a quantity that reads two ways comes back with both readings, as the Hub writes them', () => {
    expect(productCells(row(['A-1', '1.000', '5', '']), MAPPING, 'es')).toEqual({
      cells: { sku: 'A-1', stock: '1.000', low_stock_threshold: '5' },
      twoWays: { typed: '1.000', grouped: '1000', decimal: '1' },
    });
    expect(productCells(row(['A-1', '3', '-1,250', '']), MAPPING, 'en').twoWays).toEqual({ typed: '-1,250', grouped: '-1250', decimal: '-1.25' });
  });

  it('an Excel’s own number is already as the server writes it, and what is no quantity goes as written for the server to say', () => {
    expect(productCells(row(['A-1', '1.125', '2.5', ''], [false, true, true, false]), MAPPING, 'es')).toEqual({ cells: { sku: 'A-1', stock: '1.125', low_stock_threshold: '2.5' } });
    expect(productCells(row(['A-1', 'tres', '1.2.3', '']), MAPPING, 'es')).toEqual({ cells: { sku: 'A-1', stock: 'tres', low_stock_threshold: '1.2.3' } });
    expect(productCells(row(['A-1']), ['sku', '', '', ''], 'es')).toEqual({ cells: { sku: 'A-1' } });
  });
});
