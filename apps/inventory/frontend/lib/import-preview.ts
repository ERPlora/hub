// How «Check the import» shows a cell of the file: a figure with the decimal mark of the person's language, since an Excel
// brings it with a point («6.5»); a text, as the import will save it. A figure the file writes with the thousands of
// that language, which reads two ways («1.000» in Spanish), stays as written, as its row's reason quotes it.
import { decimalMark, readFigure } from '@erplora/ui/components';

import type { FileRow } from '../../../../base/frontend/lib/table-file';
import type { ProductColumn } from './import-mapping';

/** The fields that hold a figure. */
const FIGURES: ReadonlySet<ProductColumn> = new Set(['price', 'cost', 'stock', 'low_stock_threshold']);
const WITH_POINT = /^-?\d+\.\d+$/;

/** The cell of `row` at the column `index`, which goes to `field` (`''`: not imported), as `locale` writes it. */
export function previewCell(row: FileRow, { index, field }: { index: number; field: ProductColumn | '' }, locale: string): string {
  const text = row.values[index] ?? '';
  const figure = (!!field && FIGURES.has(field)) || ((!field || field.startsWith('field:')) && row.numbers?.[index]);
  const twoWays = !row.numbers?.[index] && !readFigure(text, locale).ok;
  return figure && !twoWays && WITH_POINT.test(text) ? text.replace('.', decimalMark(locale)) : text;
}
