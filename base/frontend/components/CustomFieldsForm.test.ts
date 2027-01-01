// The business's own fields on the form of a record (BASE-F145): each by its type, their refusals under them, and a
// number that cannot be read stops the save. How the customer's form uses the block, in CustomerForm.test.ts.
import { DateField, DecimalInput } from '@erplora/ui/components';
import { IonCheckbox, IonInput, IonSelect, IonTextarea } from '@ionic/vue';
import { afterEach, describe, expect, it } from 'vitest';
import { defineComponent, h, ref } from 'vue';

import { flush, mountBase } from '../__tests__/mount-base';
import type { CustomFieldValueOut } from '../operations/custom_fields';
import CustomFieldFacts from './CustomFieldFacts.vue';
import CustomFieldsForm from './CustomFieldsForm.vue';

afterEach(() => {
  document.body.innerHTML = '';
});

const field = (id: string, field_type: CustomFieldValueOut['field_type'], extra: Partial<CustomFieldValueOut> = {}): CustomFieldValueOut => ({
  field_id: id, name: id, field_type, options: [], is_required: false, sort_order: 0, value: '', ...extra,
});
const FIELDS = [
  field('notes', 'textarea', { is_required: true, value: 'Nuts' }),
  field('size', 'select', { options: ['S', 'L'], value: 'M' }),
  field('vip', 'boolean', { value: 'true' }),
  field('visits', 'number'),
  field('since', 'date'),
  field('pet', 'text'),
];

async function setup(fields = FIELDS, errors: Record<string, string> = {}) {
  const values = ref<Record<string, string>>(Object.fromEntries(fields.map((f) => [f.field_id, f.value])));
  const Host = defineComponent({
    setup: () => () => h(CustomFieldsForm, { fields, errors, modelValue: values.value, 'onUpdate:modelValue': (v: Record<string, string>) => (values.value = v) }),
  });
  const m = await mountBase(Host, { locale: 'es' });
  const form = () => m.wrapper.findComponent(CustomFieldsForm);
  return { ...m, values, form };
}

describe('CustomFieldsForm', () => {
  it('draws each field by its type, a required one with *, a select keeping the option taken out of it', async () => {
    const s = await setup();
    expect(s.wrapper.get('h3').text()).toBe('Campos personalizados');
    expect(s.wrapper.findComponent(IonTextarea).props('label')).toBe('notes *');
    expect(s.wrapper.findComponent(IonSelect).findAll('ion-select-option').map((o) => o.text())).toEqual(['S', 'L', 'M']);
    expect(s.wrapper.findComponent(IonCheckbox).props('checked')).toBe(true);
    expect(s.wrapper.findComponent(DecimalInput).props('label')).toBe('visits');
    expect(s.wrapper.findComponent(DateField).props('label')).toBe('since');
    expect(s.wrapper.findAllComponents(IonInput).some((input) => input.props('label') === 'pet')).toBe(true);
  });

  it('writes a name as long as the business likes above its box, where a field with nothing chosen does not cut it', async () => {
    const s = await setup();
    const pet = s.wrapper.findAllComponents(IonInput).filter((input) => input.props('label') === 'pet');
    const placements = [s.wrapper.findComponent(IonSelect).props('labelPlacement'), s.wrapper.findComponent(IonTextarea).props('labelPlacement')];
    expect([...placements, ...pet.map((input) => input.props('labelPlacement'))]).toEqual(['stacked', 'stacked', 'stacked']);
  });

  it('what is typed goes up by the field’s id', async () => {
    const s = await setup();
    s.wrapper.findComponent(IonCheckbox).vm.$emit('ionChange', { detail: { checked: false } });
    await flush();
    s.wrapper.findComponent(DateField).vm.$emit('update:modelValue', '2027-01-02');
    await flush();
    expect(s.values.value).toMatchObject({ vip: 'false', since: '2027-01-02' });
  });

  it('paints what the server refuses under its field', async () => {
    const s = await setup(FIELDS, { 'field_values.notes': 'Este campo es obligatorio.', 'field_values.vip': 'Elige sí o no.' });
    expect(s.wrapper.findComponent(IonTextarea).props('errorText')).toBe('Este campo es obligatorio.');
    expect(s.wrapper.get('.custom-fields__error').text()).toBe('Elige sí o no.');
  });

  it('a number that is none is told under it and stops the save, until it is one or is emptied', async () => {
    const s = await setup();
    const readable = () => (s.form().vm as unknown as { readable: () => boolean }).readable();
    s.values.value = { ...s.values.value, visits: 'tres' };
    await flush();
    expect(readable()).toBe(false);
    await flush();
    expect(s.wrapper.findComponent(DecimalInput).props('errorText')).toBe('Introduce un número.');
    for (const typed of ['1,5', '']) {
      s.values.value = { ...s.values.value, visits: typed };
      await flush();
      expect(readable()).toBe(true);
    }
  });

  it('without fields there is no block', async () => {
    const s = await setup([]);
    expect(s.wrapper.find('section').exists()).toBe(false);
  });
});

describe('CustomFieldFacts', () => {
  it('reads each field by its name and its value in words; without fields there is no block', async () => {
    const m = await mountBase(CustomFieldFacts, { props: { fields: FIELDS }, locale: 'es' });
    expect(m.wrapper.findAll('.custom-field-facts__item').map((i) => [i.get('dt').text(), i.get('dd').text()])).toEqual([
      ['notes', 'Nuts'],
      ['size', 'M'],
      ['vip', 'Sí'],
      ['visits', '—'],
      ['since', '—'],
      ['pet', '—'],
    ]);
    m.wrapper.unmount();
    const none = await mountBase(CustomFieldFacts, { props: { fields: [] } });
    expect(none.wrapper.find('section').exists()).toBe(false);
  });
});
