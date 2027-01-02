// The business's own fields on a record: between what it keeps (text: a number with a point, a day, true or false) and
// what a person types or reads. Whoever shows or edits a record's fields uses these with `CustomFieldsForm` and
// `CustomFieldFacts`.
import { decimalFieldText, decimalMark, readFigure } from '@erplora/ui/components';

import type { CustomFieldRow } from '../../../frontend/generated/operation-types/base';
import { dayRange } from './day-range';

/** One of those fields with what a record keeps in it: `value` as text, empty when it has none. */
export type CustomFieldValueOut = Pick<CustomFieldRow, 'name' | 'field_type' | 'options' | 'is_required' | 'sort_order'> & { field_id: string; value: string };
export type CustomFieldValueIn = Pick<CustomFieldValueOut, 'field_id' | 'value'>;
export const CUSTOM_FIELD_TYPES: readonly CustomFieldRow['field_type'][] = ['text', 'number', 'date', 'boolean', 'select', 'textarea'];

/** What the form opens with: each field's value as a person types it. */
export function typedCustomFields(fields: readonly CustomFieldValueOut[], locale: string): Record<string, string> {
  return Object.fromEntries(fields.map((f) => [f.field_id, f.field_type === 'number' ? decimalFieldText(f.value, locale) : f.value]));
}

/** What «Save» sends as `field_values`: every field, an emptied one too, a number as the server reads it. */
export function sentCustomFields(fields: readonly CustomFieldValueOut[], typed: Record<string, string>, locale: string): CustomFieldValueIn[] {
  return fields.map((field) => {
    const text = typed[field.field_id] ?? '';
    const read = field.field_type === 'number' ? readFigure(text, locale) : undefined;
    return { field_id: field.field_id, value: read?.ok ? (read.value ?? '') : text };
  });
}

/** A field's value as the record's screen reads it. */
export function customFieldText(field: CustomFieldValueOut, locale: string, t: (key: string) => string): string {
  if (!field.value) return '—';
  if (field.field_type === 'boolean') return t(field.value === 'true' ? 'base.customFields.yes' : 'base.customFields.no');
  if (field.field_type === 'date') return dayRange(field.value, field.value, locale);
  // Only the mark changes: `formatQuantity` would round to three decimals.
  if (field.field_type === 'number') return field.value.replace('.', decimalMark(locale));
  return field.value;
}

/** What the server refuses each field under, for the screen to tell a refusal already painted from one that is not. */
export const customFieldErrorKeys = (fields: readonly CustomFieldValueOut[]): string[] => fields.map((f) => `field_values.${f.field_id}`);
