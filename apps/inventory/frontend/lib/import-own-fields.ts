// The business's own fields in a product file (INVENTORY-F09): the column that goes to one, guessed by its header, and
// each cell as the server takes it. A figure and a day are read as the Hub's language writes them, a yes or no in either
// language; what cannot be read goes as written, for the server to say why.
import { readFigure, twoWaysText } from '@erplora/ui/components';

import type { CustomFieldValueIn, CustomFieldValueOut } from '../../../../base/frontend/operations/custom_fields';
import type { FileRow } from '../../../../base/frontend/lib/table-file';
import { normalizeHeader, type OwnFieldColumn, type ProductColumn } from './import-mapping';

const PREFIX = 'field:';
const YES = ['si', 'yes', 'true', '1'];
const NO = ['no', 'false', '0'];
const DAY = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/;

export const ownFieldColumn = (fieldId: string): OwnFieldColumn => `${PREFIX}${fieldId}`;

/** The custom field `column` goes to; none for a field of the product, or for one that is gone. */
export const ownFieldOf = (column: ProductColumn | '', fields: readonly CustomFieldValueOut[]): CustomFieldValueOut | undefined =>
  fields.find((field) => ownFieldColumn(field.field_id) === column);

/** `mapping` with each column no field of the product took going to the custom field its header names, the first one. */
export function guessOwnFields(headers: readonly string[], mapping: readonly (ProductColumn | '')[], fields: readonly CustomFieldValueOut[]): (ProductColumn | '')[] {
  const taken = new Set<string>(mapping);
  return mapping.map((column, index) => {
    if (column) return column;
    const wanted = normalizeHeader(headers[index] ?? '');
    const field = fields.find((one) => normalizeHeader(one.name) === wanted && !taken.has(ownFieldColumn(one.field_id)));
    if (!field) return '';
    taken.add(ownFieldColumn(field.field_id));
    return ownFieldColumn(field.field_id);
  });
}

function dayOf(text: string, locale: string): string {
  const [, first, second, year] = DAY.exec(text) ?? [];
  if (!year) return text;
  const [day, month] = locale.startsWith('en') ? [second, first] : [first, second];
  return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
}

function yesOrNo(text: string): string {
  const said = normalizeHeader(text);
  if (YES.includes(said)) return 'true';
  return NO.includes(said) ? 'false' : text;
}

function valueOf(field: CustomFieldValueOut, text: string, locale: string): string {
  if (field.field_type === 'boolean') return yesOrNo(text);
  if (field.field_type === 'date') return dayOf(text, locale);
  if (field.field_type !== 'number') return text;
  const read = readFigure(text, locale);
  return read.ok && read.value !== null ? read.value : text;
}

/** What `row` says of the custom fields its columns go to, the empty cells left out; or the `reason` it cannot be sent:
 *  a figure that reads two ways. */
export function ownFieldValues(
  row: FileRow,
  mapping: readonly (ProductColumn | '')[],
  { fields, locale }: { fields: readonly CustomFieldValueOut[]; locale: string },
): { values: CustomFieldValueIn[]; reason?: string } {
  const values: CustomFieldValueIn[] = [];
  for (const [index, column] of mapping.entries()) {
    const field = ownFieldOf(column, fields);
    const text = (row.values[index] ?? '').trim();
    if (!field || !text) continue;
    const asIs = !!row.numbers?.[index];
    const twoWays = field.field_type === 'number' && !asIs ? twoWaysText(text, locale) : '';
    if (twoWays) return { values, reason: `${field.name}: ${twoWays}` };
    values.push({ field_id: field.field_id, value: asIs ? text : valueOf(field, text, locale) });
  }
  return { values };
}
