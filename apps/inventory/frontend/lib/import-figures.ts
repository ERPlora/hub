// The quantities of a product file, its stock and its threshold, as a person writes them in a CSV or in a text cell
// of an Excel: read in the Hub's language as every quantity field of Inventory reads them (`readQuantity`), so
// «1.000» in Spanish reads two ways and its row says so instead of importing another stock. An Excel's own numbers
// come already as the server writes them («6.5»); what is no quantity goes as written, for the server to say why.
import { decimalFieldText } from '@erplora/ui/components';

import type { FileRow } from '../../../../base/frontend/lib/table-file';
import { mapRow, PRODUCT_IMPORT_FIELDS, type ProductColumn, type ProductImportField } from './import-mapping';
import { readQuantity } from './quantity';

const QUANTITIES: readonly ProductImportField[] = ['stock', 'low_stock_threshold'];

type Cells = Partial<Record<ProductImportField, string>>;

/** A quantity of the file that reads two ways: as written, and both readings as the Hub writes them. */
export interface TwoWaysCell {
  typed: string;
  grouped: string;
  decimal: string;
}

/** `typed` as the server reads it, a stock below zero (-3) included; a quantity that reads two ways, its readings. */
function quantityCell(typed: string, locale: string): { cell: string } | { twoWays: TwoWaysCell } {
  const text = typed.trim();
  const sign = text.startsWith('-') ? '-' : '';
  const read = readQuantity(text.slice(sign.length), locale);
  if (read.ok) return { cell: read.value === null ? typed : sign + read.value };
  if (!read.twoWays) return { cell: typed };
  const [grouped, decimal] = [read.twoWays.grouped, read.twoWays.decimal].map((reading) => decimalFieldText(sign + reading, locale));
  return { twoWays: { typed: text, grouped, decimal } };
}

/** The cells of `row` by the product's field each of `columns` goes to, its quantities as the server reads them; with
 *  `twoWays`, the first quantity that reads two ways. */
export function productCells(row: FileRow, columns: readonly (ProductColumn | '')[], locale: string): { cells: Cells; twoWays?: TwoWaysCell } {
  const mapping = columns.map((column) => PRODUCT_IMPORT_FIELDS.find((field) => field === column) ?? '');
  const cells: Cells = mapRow(row.values, mapping);
  for (const field of QUANTITIES) {
    const typed = cells[field];
    if (typed === undefined || row.numbers?.[mapping.indexOf(field)]) continue;
    const read = quantityCell(typed, locale);
    if ('twoWays' in read) return { cells, twoWays: read.twoWays };
    cells[field] = read.cell;
  }
  return { cells };
}
