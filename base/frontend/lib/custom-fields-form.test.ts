import { describe, expect, it } from 'vitest';
import { defineComponent, h, nextTick, ref } from 'vue';

import { mountBase } from '../__tests__/mount-base';
import type { CustomFieldValueOut } from '../operations/custom_fields';
import { type CustomFieldsFormState, useCustomFieldsForm } from './custom-fields-form';

const field = (id: string, field_type: CustomFieldValueOut['field_type'], value = ''): CustomFieldValueOut => ({
  field_id: id, name: id, field_type, options: [], is_required: false, sort_order: 0, value,
});

async function setup(initial: CustomFieldValueOut[]) {
  const fields = ref(initial);
  let form!: CustomFieldsFormState;
  const Host = defineComponent({
    setup() {
      form = useCustomFieldsForm(() => fields.value);
      return () => h('div');
    },
  });
  await mountBase(Host, { locale: 'es' });
  return { fields, form };
}

describe('useCustomFieldsForm', () => {
  it('opens with what the record keeps, as a person types it, with nothing changed', async () => {
    const { form } = await setup([field('n', 'number', '1250.5'), field('t', 'text')]);
    expect(form.values.value).toEqual({ n: '1250,5', t: '' });
    expect(form.changed.value).toBe(false);
    expect(form.sent()).toEqual({ field_values: [] });
  });

  it('sends only what was changed, a number as the server reads it and an emptied one too', async () => {
    const { form } = await setup([field('n', 'number', '1.5'), field('t', 'text', 'Luna'), field('u', 'text', 'x')]);
    form.values.value = { ...form.values.value, n: '1.250,75', t: '' };
    expect(form.changed.value).toBe(true);
    expect(form.sent()).toEqual({ field_values: [{ field_id: 'n', value: '1250.75' }, { field_id: 't', value: '' }] });
    form.values.value = { ...form.values.value, n: '1,5', t: 'Luna' };
    expect(form.changed.value).toBe(false);
  });

  it('keeps what was typed when the fields arrive or change meanwhile, and forgets a field that went', async () => {
    const { fields, form } = await setup([field('t', 'text')]);
    form.values.value = { t: 'Rex' };
    fields.value = [field('t', 'text'), field('n', 'number', '2')];
    await nextTick();
    expect(form.values.value).toEqual({ t: 'Rex', n: '2' });
    fields.value = [field('n', 'number', '2')];
    await nextTick();
    expect(form.changed.value).toBe(false);
    expect(form.sent()).toEqual({ field_values: [] });
  });

  it('starts over, and sends nothing of a business without fields', async () => {
    const { fields, form } = await setup([field('t', 'text')]);
    form.values.value = { t: 'Rex' };
    form.reset();
    expect(form.values.value).toEqual({ t: '' });
    fields.value = [];
    await nextTick();
    expect(form.sent()).toEqual({});
  });
});
