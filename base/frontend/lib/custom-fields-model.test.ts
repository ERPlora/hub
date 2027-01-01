// The business's own fields of a record as the model of its form (`OperationFields`, through `operationFormOf`): each by
// the name the server refuses it under, with the control of its type, and the values it opens with and sends.
import { describe, expect, it } from 'vitest';

import type { CustomFieldValueOut } from '../operations/custom_fields';
import { customFieldName, customFieldsModel, customFieldValues, sentCustomFieldValues } from './custom-fields-model';

function own(field_id: string, field_type: CustomFieldValueOut['field_type'], said: Partial<CustomFieldValueOut> = {}): CustomFieldValueOut {
  return { field_id, name: `Field ${field_id}`, field_type, options: [], is_required: false, sort_order: 0, value: '', ...said };
}

const FIELDS = [
  own('f1', 'text', { name: 'Allergies', is_required: true, value: 'Nuts' }),
  own('f2', 'number', { name: 'Visits', value: '1250.5' }),
  own('f3', 'date', { name: 'Since' }),
  own('f4', 'boolean', { name: 'Checked', value: 'true' }),
  own('f5', 'select', { name: 'Zone', options: ['North', 'South'], value: 'South' }),
  own('f6', 'textarea', { name: 'Story' }),
  own('f7', 'boolean', { name: 'Unsaid' }),
];

describe('customFieldsModel', () => {
  it('gives each field by the name the server refuses it under, with the control of its type and its options', () => {
    const model = customFieldsModel('customer.customer.update', FIELDS);
    expect(model.operation).toBe('customer.customer.update');
    expect(model.fields.map(({ name, kind }) => [name, kind])).toEqual([
      ['field_values.f1', 'text'],
      ['field_values.f2', 'number'],
      ['field_values.f3', 'date'],
      ['field_values.f4', 'switch'],
      ['field_values.f5', 'choice'],
      ['field_values.f6', 'textarea'],
      ['field_values.f7', 'switch'],
    ]);
    expect(model.fields[4].options).toEqual([
      { value: 'North', label: 'North' },
      { value: 'South', label: 'South' },
    ]);
    expect(customFieldName('f1')).toBe('field_values.f1');
  });

  it('marks a required one with an asterisk after its name, and asks none to be filled in before the server says so', () => {
    const [allergies, visits] = customFieldsModel('customer.customer.update', FIELDS).fields;
    expect([allergies.label, allergies.required, visits.label]).toEqual(['Allergies *', true, 'Visits']);
    expect([allergies.min_length, allergies.max_length, allergies.default]).toEqual([null, null, null]);
  });
});

describe('customFieldValues', () => {
  it('opens each field as a person types it: a number with the mark of the page and a yes or no as a switch', () => {
    expect(customFieldValues(FIELDS, 'es')).toEqual({
      'field_values.f1': 'Nuts',
      'field_values.f2': '1250,5',
      'field_values.f3': '',
      'field_values.f4': true,
      'field_values.f5': 'South',
      'field_values.f6': '',
      'field_values.f7': false,
    });
  });
});

describe('sentCustomFieldValues', () => {
  it('sends every field, an emptied one too, a number as the server reads it and one left as it opened as the record keeps it', () => {
    const typed = { ...customFieldValues(FIELDS, 'es'), 'field_values.f1': '', 'field_values.f2': '1.250,75', 'field_values.f4': false };
    expect(sentCustomFieldValues(FIELDS, typed, 'es')).toEqual([
      { field_id: 'f1', value: '' },
      { field_id: 'f2', value: '1250.75' },
      { field_id: 'f3', value: '' },
      { field_id: 'f4', value: 'false' },
      { field_id: 'f5', value: 'South' },
      { field_id: 'f6', value: '' },
      { field_id: 'f7', value: '' },
    ]);
  });
});
