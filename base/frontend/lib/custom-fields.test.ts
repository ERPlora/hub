import { describe, expect, it } from 'vitest';

import type { CustomFieldValueOut } from '../operations/custom_fields';
import { customFieldErrorKeys, customFieldText, sentCustomFields, typedCustomFields } from './custom-fields';

const field = (id: string, field_type: CustomFieldValueOut['field_type'], value: string): CustomFieldValueOut => ({
  field_id: id, name: id, field_type, options: [], is_required: false, sort_order: 0, value,
});
const t = (key: string) => key;

describe('the custom fields of a record, between what it keeps and what a person types', () => {
  const FIELDS = [field('n', 'number', '1250.5'), field('d', 'date', '2027-01-02'), field('e', 'text', '')];

  it('the form opens with each value as a person types it', () => {
    expect(typedCustomFields(FIELDS, 'es')).toEqual({ n: '1250,5', d: '2027-01-02', e: '' });
  });

  it('every field goes up, an emptied one too, a number as the server reads it', () => {
    expect(sentCustomFields(FIELDS, { n: '1.250,75', d: '' }, 'es')).toEqual([
      { field_id: 'n', value: '1250.75' },
      { field_id: 'd', value: '' },
      { field_id: 'e', value: '' },
    ]);
    expect(sentCustomFields([FIELDS[0]], { n: 'tres' }, 'es')).toEqual([{ field_id: 'n', value: 'tres' }]);
  });

  it('a value reads as its screen shows it: a yes or no in words, a day and a number as the language writes them', () => {
    expect(customFieldText(field('b', 'boolean', 'true'), 'es', t)).toBe('base.customFields.yes');
    expect(customFieldText(field('b', 'boolean', 'false'), 'es', t)).toBe('base.customFields.no');
    expect(customFieldText(FIELDS[1], 'es', t)).toBe('2 ene 2027');
    expect(customFieldText(field('n', 'number', '3.14159'), 'es', t)).toBe('3,14159');
    expect(customFieldText(field('v', 'text', 'v 1.5'), 'es', t)).toBe('v 1.5');
    expect(customFieldText(FIELDS[2], 'es', t)).toBe('—');
  });

  it('names what the server refuses each one under', () => {
    expect(customFieldErrorKeys(FIELDS)).toEqual(['field_values.n', 'field_values.d', 'field_values.e']);
  });
});
