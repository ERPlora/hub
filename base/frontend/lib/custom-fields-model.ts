// The business's own fields of a record as the model of its form: `OperationFields` paints them with the same controls
// as the record's other fields (through `operationFormOf`). Each goes by the name the server refuses it under
// (`field_values.<id>`), so its refusal lands under it; a required one carries an asterisk after its name, and the server
// still says when it is empty. Their definitions come with the record, as the business keeps them today.
import type { OperationFieldValue, OperationFormKind, OperationFormModel } from '@erplora/ui/components';

import type { CustomFieldType, CustomFieldValueIn, CustomFieldValueOut } from '../operations/custom_fields';
import { sentCustomFields, typedCustomFields } from './custom-fields';

const KINDS: Record<CustomFieldType, OperationFormKind> = {
  text: 'text',
  number: 'number',
  date: 'date',
  boolean: 'switch',
  select: 'choice',
  textarea: 'textarea',
};

/** The name a field of the business goes by in a form. */
export const customFieldName = (fieldId: string): string => `field_values.${fieldId}`;

export function customFieldsModel(operation: string, fields: readonly CustomFieldValueOut[]): OperationFormModel {
  return {
    operation,
    fields: fields.map((field) => ({
      name: customFieldName(field.field_id),
      label: field.is_required ? `${field.name} *` : field.name,
      kind: KINDS[field.field_type],
      required: field.is_required,
      min_length: null,
      max_length: null,
      minimum: null,
      maximum: null,
      options: field.options.map((option) => ({ value: option, label: option })),
      placeholder: '',
      default: null,
      hint: '',
      search: null,
    })),
  };
}

/** What the form opens with: each field as a person types it, a yes or no as a switch. */
export function customFieldValues(fields: readonly CustomFieldValueOut[], locale: string): Record<string, OperationFieldValue> {
  const typed = typedCustomFields(fields, locale);
  return Object.fromEntries(
    fields.map((field) => [customFieldName(field.field_id), field.field_type === 'boolean' ? field.value === 'true' : typed[field.field_id]]),
  );
}

/** What «Save» sends of them: every field, an emptied one too, a number as the server reads it; one left as it opened,
 *  as the record keeps it (a yes or no never said stays unsaid). */
export function sentCustomFieldValues(
  fields: readonly CustomFieldValueOut[],
  values: Readonly<Record<string, OperationFieldValue | undefined>>,
  locale: string,
): CustomFieldValueIn[] {
  const opened = customFieldValues(fields, locale);
  const kept = typedCustomFields(fields, locale);
  const typed = Object.fromEntries(
    fields.map(({ field_id: id }) => {
      const value = values[customFieldName(id)];
      if (value === undefined || value === opened[customFieldName(id)]) return [id, kept[id]];
      return [id, typeof value === 'boolean' ? String(value) : value];
    }),
  );
  return sentCustomFields(fields, typed, locale);
}
