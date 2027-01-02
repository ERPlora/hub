// The business's own fields of a form painted with `OperationFields` that sends only what changed (the product's): their
// values by the name each goes by, whether one changed, and what «Save» sends of them.
import { describe, expect, it } from 'vitest';
import { ref } from 'vue';

import type { CustomFieldValueOut } from '../operations/custom_fields';
import { useCustomFieldValues } from './custom-field-values';

function own(field_id: string, field_type: CustomFieldValueOut['field_type'], value = ''): CustomFieldValueOut {
  return { field_id, name: field_id, field_type, options: [], is_required: false, sort_order: 0, value };
}

const FIELDS = [own('origin', 'text', 'Lugo'), own('weight', 'number', '1.5'), own('checked', 'boolean')];

describe('useCustomFieldValues', () => {
  it('opens with each field as a person types it, by the name it goes by, and nothing changed', () => {
    const form = useCustomFieldValues(() => FIELDS, () => 'es');
    expect(form.values.value).toEqual({ 'field_values.origin': 'Lugo', 'field_values.weight': '1,5', 'field_values.checked': false });
    expect(form.changed.value).toBe(false);
    expect(form.sent()).toEqual({ field_values: [] });
  });

  it('sends only what changed, a number as the server reads it and a yes or no said', () => {
    const form = useCustomFieldValues(() => FIELDS, () => 'es');
    form.values.value = { ...form.values.value, 'field_values.weight': '2,75', 'field_values.checked': true };
    expect(form.changed.value).toBe(true);
    expect(form.sent()).toEqual({
      field_values: [
        { field_id: 'weight', value: '2.75' },
        { field_id: 'checked', value: 'true' },
      ],
    });
  });

  it('typed back as it opened is no change, and starting again forgets what was typed', () => {
    const form = useCustomFieldValues(() => FIELDS, () => 'es');
    form.values.value = { ...form.values.value, 'field_values.origin': 'Vigo' };
    form.values.value = { ...form.values.value, 'field_values.origin': 'Lugo' };
    expect(form.changed.value).toBe(false);
    form.values.value = { ...form.values.value, 'field_values.origin': 'Vigo' };
    form.reset();
    expect(form.values.value['field_values.origin']).toBe('Lugo');
  });

  it('a field that changes with the form open shows its new value; what was typed in another stays', () => {
    const fields = ref(FIELDS);
    const form = useCustomFieldValues(() => fields.value, () => 'en');
    form.values.value = { ...form.values.value, 'field_values.origin': 'Vigo' };
    fields.value = [FIELDS[0], own('weight', 'number', '3'), FIELDS[2]];
    expect([form.values.value['field_values.origin'], form.values.value['field_values.weight']]).toEqual(['Vigo', '3']);
  });

  it('sends nothing of them in a business without its own fields', () => {
    expect(useCustomFieldValues(() => [], () => 'en').sent()).toEqual({});
  });
});
