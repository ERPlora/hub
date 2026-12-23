// How «Check the import» shows a cell of the file: a figure with the decimal mark of the person's language, since an Excel
// brings it with a point («6.5»); a text, as the import will save it.
import { decimalMark } from '@erplora/ui/components';

import type { FileRow } from '../../../../base/frontend/lib/table-file';
import type { ProductImportField } from './import-mapping';

/** The fields that hold a figure. */
const FIGURES: ReadonlySet<ProductImportField> = new Set(['price', 'cost', 'stock', 'low_stock_threshold']);
const WITH_POINT = /^-?\d+\.\d+$/;

/** The cell of `row` at the column `index`, which goes to `field` (`''`: not imported), as `locale` writes it. */
export function previewCell(row: FileRow, { index, field }: { index: number; field: ProductImportField | '' }, locale: string): string {
  const text = row.values[index] ?? '';
  const figure = field ? FIGURES.has(field) : row.numbers?.[index];
  return figure && WITH_POINT.test(text) ? text.replace('.', decimalMark(locale)) : text;
}
