/* eslint-disable vue/one-component-per-file -- the ion-popover stub and the host of each case */
// The card's form (CUSTOMER-F01, F04, F11): one form for «Add» and «Edit». Name, phone, email, tax
// id and company in sight; the rest behind «More details» when adding; in «Edit» everything, the
// custom fields with their own control and «Active». The server's 422 lands under its field, and so does
// a number the browser cannot read, which stops the save; a date is picked in the app's calendar. The
// country is the shared Combo (the product's `ok-combo`): typed to filter, stored as
// its ISO code, clearable.
import { Combo, type ComboOption, DateField } from '@erplora/ui/components';
import { IonCheckbox, IonInput, IonSelect, IonTextarea } from '@ionic/vue';
import { afterEach, describe, expect, it } from 'vitest';
import { defineComponent, h, ref } from 'vue';

import { pick } from '../../../../base/frontend/__tests__/date-time-fields';
import { flush, mountCustomer } from '../__tests__/mount-customer';
import { countryOptions } from '../lib/countries';
import { blankCustomer, type CustomerFields } from '../lib/customerForm';
import type { CustomFieldValueOut } from '../../../../base/frontend/operations/custom_fields';
import AnnualDateField from './AnnualDateField.vue';
import CustomerForm from './CustomerForm.vue';
import source from './CustomerForm.vue?raw';

const FIELDS: CustomFieldValueOut[] = [
  { field_id: 'f1', name: 'Allergies', field_type: 'textarea', options: [], is_required: true, sort_order: 0, value: 'Nuts' },
  { field_id: 'f2', name: 'Dye', field_type: 'select', options: ['Blonde', 'Brown'], is_required: false, sort_order: 1, value: '' },
  { field_id: 'f3', name: 'Newsletter', field_type: 'boolean', options: [], is_required: false, sort_order: 2, value: 'true' },
  { field_id: 'f4', name: 'Visits', field_type: 'number', options: [], is_required: false, sort_order: 3, value: '' },
  { field_id: 'f5', name: 'First visit', field_type: 'date', options: [], is_required: false, sort_order: 4, value: '' },
  { field_id: 'f6', name: 'Hair type', field_type: 'text', options: [], is_required: false, sort_order: 5, value: '' },
];

/** `ion-popover` presents itself only in a real browser: the stub shows the Combo's list while open. */
const PopoverStub = defineComponent({
  name: 'IonPopover',
  inheritAttrs: false,
  props: { isOpen: Boolean, event: { type: null, default: undefined } },
  emits: ['didDismiss', 'willPresent', 'didPresent'],
  setup(props, { slots, attrs }) {
    return () => (props.isOpen ? h('div', { ...attrs, 'data-stub': 'ion-popover' }, slots.default?.()) : null);
  },
});

afterEach(() => {
  document.body.replaceChildren();
});

/** The message painted under a field (none: `undefined`). */
// Ionic's property holds '' once Vue clears it: no message either way.
const errorText = (id: string): string | undefined =>
  document.querySelector<HTMLElement & { errorText?: string }>(`ion-input[data-testid="customer-form-${id}"]`)!.errorText || undefined;

interface Setup {
  mode?: 'create' | 'edit';
  errors?: Record<string, string>;
  form?: Partial<CustomerFields>;
  customFields?: CustomFieldValueOut[];
  locale?: 'en' | 'es';
}

async function setup(options: Setup = {}) {
  const form = ref<CustomerFields>({ ...blankCustomer(), ...options.form });
  const values = ref<Record<string, string>>(Object.fromEntries((options.customFields ?? []).map((f) => [f.field_id, f.value])));
  const Host = defineComponent({
    setup: () => () =>
      h(CustomerForm, {
        modelValue: form.value,
        'onUpdate:modelValue': (v: CustomerFields) => (form.value = v),
        fieldValues: values.value,
        'onUpdate:fieldValues': (v: Record<string, string>) => (values.value = v),
        mode: options.mode ?? 'create',
        errors: options.errors ?? {},
        customFields: options.customFields ?? [],
      }),
  });
  const m = await mountCustomer(Host, { locale: options.locale, stubs: { IonPopover: PopoverStub }, attachTo: document.body });
  const hook = (id: string) => (c: { attributes(name: string): string | undefined }) =>
    c.attributes('data-testid') === `customer-form-${id}`;
  const input = (id: string) => m.wrapper.findAllComponents(IonInput).find(hook(id));
  const select = (id: string) => m.wrapper.findAllComponents(IonSelect).find(hook(id));
  const textarea = (id: string) => m.wrapper.findAllComponents(IonTextarea).find(hook(id));
  const checkbox = (id: string) => m.wrapper.findAllComponents(IonCheckbox).find(hook(id));
  const date = (id: string) => m.wrapper.findAllComponents(DateField).find((c) => c.props('testid') === `customer-form-${id}`);
  const shownFields = () =>
    m.wrapper
      .findAll('[data-field]')
      .filter((el) => !el.element.closest('details:not([open])'))
      .map((el) => el.attributes('data-field'));
  const country = () => m.wrapper.findComponent(Combo);
  const countryField = () => m.wrapper.get('ion-input[data-testid="customer-form-country"]');
  /** The ids of the options the country's list shows. */
  const countryShown = () =>
    m.wrapper.findAll('[data-testid^="customer-form-country-option-"]').map((o) => o.attributes('data-testid')!.replace('customer-form-country-option-', ''));
  /** Types in the country field, as a person does. */
  async function typeCountry(text: string) {
    countryField().element.dispatchEvent(new CustomEvent('ionInput', { detail: { value: text } }));
    await flush();
  }
  return { ...m, form, values, input, select, textarea, checkbox, date, shownFields, country, countryField, countryShown, typeCountry };
}

describe('CustomerForm: «Add» (F01)', () => {
  it('shows name, phone, email, tax id and company; the rest waits behind a closed «More details»', async () => {
    const s = await setup();
    expect(s.shownFields()).toEqual(['name', 'phone', 'email', 'tax_id', 'company_name']);
    const more = s.wrapper.get('[data-testid="customer-form-more"]');
    expect(more.element.tagName).toBe('DETAILS');
    expect((more.element as HTMLDetailsElement).open).toBe(false);
    expect(more.get('summary').text()).toBe('More details');
    expect(s.input('name')!.props('label')).toBe('Name');
    expect(s.wrapper.find('[data-testid="customer-form-active"]').exists()).toBe(false);
  });

  it('«More details» opens address, city, postal code, country, dates, source, stage, channel and notes', async () => {
    const s = await setup();
    const more = s.wrapper.get('[data-testid="customer-form-more"]');
    (more.element as HTMLDetailsElement).open = true;
    await more.trigger('toggle');
    expect(s.shownFields()).toEqual([
      'name',
      'phone',
      'email',
      'tax_id',
      'company_name',
      'address',
      'city',
      'postal_code',
      'country',
      'birthday',
      'anniversary',
      'source',
      'lifecycle_stage',
      'preferred_channel',
      'notes',
    ]);
  });

  it('every typed value goes up as a new model; the phone is a phone field with its hint', async () => {
    const s = await setup();
    await s.input('name')!.setValue('Ana');
    await s.input('phone')!.setValue('600 111 222');
    expect(s.form.value).toMatchObject({ name: 'Ana', phone: '600 111 222' });
    const phone = s.input('phone')!;
    expect([phone.props('type'), phone.props('inputmode'), phone.props('helperText')]).toEqual([
      'tel',
      'tel',
      "With no prefix it is read as a number of this business's country; for another one, write its prefix (+44…).",
    ]);
    expect(s.input('email')!.props('type')).toBe('email');
  });

  it('paints a 422 under its field, and opens «More details» when the field is in there', async () => {
    const s = await setup({ errors: { phone: 'Not a valid phone', country: 'Choose a country from the list.' } });
    const phone = s.input('phone')!;
    expect(phone.props('errorText')).toBe('Not a valid phone');
    expect(phone.classes()).toEqual(expect.arrayContaining(['ion-invalid', 'ion-touched']));
    expect((s.wrapper.get('[data-testid="customer-form-more"]').element as HTMLDetailsElement).open).toBe(true);
    expect(s.country().props('errorText')).toBe('Choose a country from the list.');
    expect(s.countryField().classes()).toEqual(expect.arrayContaining(['ion-invalid', 'ion-touched']));
  });

  it('the birthday and the anniversary are a day and a month, the year only if known, as the card keeps them', async () => {
    const s = await setup({ locale: 'es', form: { anniversary: '2010-05-06' }, errors: { birthday: 'Introduce una fecha válida.' } });
    const day = (id: string) => s.wrapper.findAllComponents(AnnualDateField).find((c) => c.props('testid') === `customer-form-${id}`)!;
    expect(['birthday', 'anniversary'].map((id) => [day(id).props('label'), day(id).props('modelValue'), day(id).props('errorText')])).toEqual([
      ['Cumpleaños', '', 'Introduce una fecha válida.'],
      ['Aniversario', '2010-05-06', undefined],
    ]);
    expect(s.date('birthday')).toBeUndefined();
    day('birthday').vm.$emit('update:modelValue', '--03-12');
    await flush();
    day('anniversary').vm.$emit('update:modelValue', '');
    await flush();
    expect([s.form.value.birthday, s.form.value.anniversary]).toEqual(['--03-12', '']);
  });

  it('source, stage and channel are selects with their names; a card from an import keeps «Import»', async () => {
    const s = await setup({ form: { source: 'import' } });
    const texts = (id: string) => s.select(id)!.findAll('ion-select-option').map((o) => o.text());
    expect(texts('source')).toEqual(['Walk-in', 'Phone', 'WhatsApp', 'Email', 'Website', 'Social media', 'Referral', 'Other', 'Import']);
    expect(texts('lifecycle_stage')).toEqual(['Lead', 'Prospect', '1st purchase', 'Active', 'At risk', 'Dormant', 'Churned', 'VIP']);
    expect(texts('preferred_channel')).toEqual(['None', 'Email', 'SMS', 'WhatsApp', 'Phone']);
    const fresh = await setup();
    expect(fresh.select('source')!.findAll('ion-select-option')).toHaveLength(8);
  });
});

describe('CustomerForm: the country (F01, F04)', () => {
  it('is the shared Combo with every country: Spain first, the rest by name, the code as id and hint', async () => {
    const s = await setup();
    const country = s.country();
    expect([country.props('label'), country.props('testid'), country.props('modelValue')]).toEqual(['Country', 'customer-form-country', null]);
    const options = country.props('options') as ComboOption[];
    expect(options).toHaveLength(countryOptions('en').length);
    expect(options.slice(0, 3)).toEqual([
      { id: 'ES', label: 'Spain', hint: 'ES' },
      { id: 'AF', label: 'Afghanistan', hint: 'AF' },
      { id: 'AX', label: 'Åland Islands', hint: 'AX' },
    ]);
  });

  it('shows the stored country by its name in the page language', async () => {
    const s = await setup({ form: { country: 'FR' } });
    expect(s.country().props('modelValue')).toEqual({ id: 'FR', label: 'France', hint: 'FR' });
    const es = await setup({ form: { country: 'FR' }, locale: 'es' });
    expect(es.country().props('modelValue')).toEqual({ id: 'FR', label: 'Francia', hint: 'FR' });
    expect((es.country().props('options') as ComboOption[])[0]).toEqual({ id: 'ES', label: 'España', hint: 'ES' });
  });

  it('finds a country while typing its name, without accents or case, or its code', async () => {
    const s = await setup({ locale: 'es' });
    await s.typeCountry('alemania');
    expect(s.countryShown()).toEqual(['DE']);
    await s.typeCountry('peru');
    expect(s.countryShown()).toEqual(['PE']);
    await s.typeCountry('gb');
    expect(s.countryShown()).toEqual(['GB']);
    await s.typeCountry('FR');
    expect(s.countryShown()).toContain('FR');
  });

  it('a pick stores its two-letter code', async () => {
    const s = await setup({ form: { country: 'FR' } });
    await s.typeCountry('germ');
    await s.wrapper.get('[data-testid="customer-form-country-option-DE"]').trigger('click');
    await flush();
    expect(s.form.value.country).toBe('DE');
    expect(s.country().props('modelValue')).toEqual({ id: 'DE', label: 'Germany', hint: 'DE' });
  });

  it('clearing the field leaves the card without a country', async () => {
    const s = await setup({ mode: 'edit', form: { country: 'FR' } });
    await s.wrapper.get('[data-testid="customer-form-country-clear"]').trigger('click');
    await flush();
    expect(s.form.value.country).toBe('');
    expect(s.country().props('modelValue')).toBeNull();
  });

  it('a stored code it does not know is shown as stored and kept until someone changes it', async () => {
    const s = await setup({ mode: 'edit', form: { country: 'XQ' } });
    expect(s.country().props('modelValue')).toEqual({ id: 'XQ', label: 'XQ' });
    await s.typeCountry('spa');
    s.countryField().element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    await flush();
    expect(s.form.value.country).toBe('XQ');
    expect(s.country().emitted('update:modelValue')).toBeUndefined();
  });
});

describe('CustomerForm: «Edit» (F04)', () => {
  it('the birthday and the anniversary take two columns of the grid when two fit, so «Month» is never cut', async () => {
    const s = await setup({ mode: 'edit' });
    const double = s.wrapper.findAll('.customer-form__double').map((el) => el.attributes('data-field'));
    expect(double).toEqual(['birthday', 'anniversary']);
    expect(source).toMatch(/@container \(min-width: 26\.75rem\) \{\s*\.customer-form__double \{\s*grid-column: span 2;/);
  });

  it('shows every field at once, then the custom fields, then «Active»', async () => {
    const s = await setup({ mode: 'edit', customFields: FIELDS });
    expect(s.wrapper.find('details').exists()).toBe(false);
    expect(s.shownFields().slice(0, 15)).toEqual([
      'name',
      'phone',
      'email',
      'tax_id',
      'company_name',
      'address',
      'city',
      'postal_code',
      'country',
      'birthday',
      'anniversary',
      'source',
      'lifecycle_stage',
      'preferred_channel',
      'notes',
    ]);
    expect(s.wrapper.get('section[data-testid="customer-form-custom-fields"] h3').text()).toBe('Custom fields');
    expect(s.wrapper.findComponent(IonCheckbox).exists()).toBe(true);
    expect(s.wrapper.get('[data-testid="customer-form-active"]').text()).toBe('Active');
  });

  it('draws each custom field by its type; a required one is marked with *', async () => {
    const s = await setup({ mode: 'edit', customFields: FIELDS });
    const allergies = s.textarea('field-f1')!;
    expect([allergies.props('label'), allergies.props('modelValue')]).toEqual(['Allergies *', 'Nuts']);
    const dye = s.select('field-f2')!;
    expect(dye.findAll('ion-select-option').map((o) => o.text())).toEqual(['Blonde', 'Brown']);
    const newsletter = s.checkbox('field-f3')!;
    expect(newsletter.props('checked')).toBe(true);
    // A number field is a text box with the decimal keyboard: a number box drops the comma a person types in Spanish.
    expect([s.input('field-f4')!.props('type'), s.input('field-f4')!.props('inputmode')]).toEqual(['text', 'decimal']);
    expect([s.date('field-f5')!.props('label'), s.date('field-f5')!.props('required')]).toEqual(['First visit', false]);
    expect(s.input('field-f6')!.props('type')).toBe('text');
  });

  it('a select keeps showing the option the card holds after it was taken out of the field, beside today\'s ones', async () => {
    const s = await setup({ mode: 'edit', customFields: [{ ...FIELDS[1], value: 'Red' }] });
    const dye = s.select('field-f2')!;
    expect(dye.props('modelValue')).toBe('Red');
    expect(dye.findAll('ion-select-option').map((o) => o.text())).toEqual(['Blonde', 'Brown', 'Red']);
  });

  it('a date custom field is the app’s own calendar: its day goes up as the ISO day; a required one has no «Clear»', async () => {
    const required = { ...FIELDS[4], field_id: 'f7', name: 'Last patch test', is_required: true, value: '2026-01-15' };
    const s = await setup({ mode: 'edit', customFields: [FIELDS[4], required] });
    await pick(document.querySelector('ion-input[data-testid="customer-form-field-f5"]'), '2026-02-01');
    expect([s.values.value.f5, s.values.value.f7]).toEqual(['2026-02-01', '2026-01-15']);
    expect([s.date('field-f7')!.props('label'), s.date('field-f7')!.props('required')]).toEqual(['Last patch test *', true]);
  });

  it('a custom field\'s change goes up in the field values; a yes/no is true or false', async () => {
    const s = await setup({ mode: 'edit', customFields: FIELDS });
    await s.input('field-f6')!.setValue('Curly');
    expect(s.values.value.f6).toBe('Curly');
    s.checkbox('field-f3')!.vm.$emit('ionChange', { detail: { checked: false } });
    await flush();
    expect(s.values.value.f3).toBe('false');
  });

  it('paints the server\'s message of a custom field under it (field_values.<id>)', async () => {
    const s = await setup({ mode: 'edit', customFields: FIELDS, errors: { 'field_values.f4': 'Enter a number.' } });
    expect(s.input('field-f4')!.props('errorText')).toBe('Enter a number.');
  });

  it('a number field holding no number («tres») is told under it, as the server words it, and stops the save', async () => {
    const s = await setup({ mode: 'edit', customFields: FIELDS, locale: 'es', errors: { phone: 'No es un teléfono válido.' } });
    // A date field is never asked: its calendar only gives real days.
    s.values.value = { ...s.values.value, f4: 'tres', f5: 'tres' };
    await flush();
    expect(s.wrapper.findComponent(CustomerForm).vm.readable()).toBe(false);
    await flush();
    expect(['field-f4', 'field-f5', 'phone'].map(errorText)).toEqual([
      'Introduce un número.',
      undefined,
      'No es un teléfono válido.',
    ]);
    expect(s.input('field-f4')!.classes()).toContain('ion-invalid');
    expect(errorText('anniversary-day')).toBeUndefined();
  });

  it('a number with a comma or a point («1,5», «1.5») lets the save go, and a previous «cannot read» is gone', async () => {
    const s = await setup({ mode: 'edit', customFields: FIELDS });
    s.values.value = { ...s.values.value, f4: 'tres' };
    await flush();
    expect(s.wrapper.findComponent(CustomerForm).vm.readable()).toBe(false);
    for (const typed of ['1,5', '1.5', '']) {
      s.values.value = { ...s.values.value, f4: typed };
      await flush();
      expect(s.wrapper.findComponent(CustomerForm).vm.readable()).toBe(true);
    }
    await flush();
    expect(errorText('field-f4')).toBeUndefined();
  });

  it('a number written with its thousands («1.250,75») lets the save go; one that reads two ways («1.250») says so and stops it', async () => {
    const s = await setup({ mode: 'edit', customFields: FIELDS, locale: 'es' });
    s.values.value = { ...s.values.value, f4: '1.250,75' };
    await flush();
    expect(s.wrapper.findComponent(CustomerForm).vm.readable()).toBe(true);
    s.values.value = { ...s.values.value, f4: '1.250' };
    await flush();
    expect(s.wrapper.findComponent(CustomerForm).vm.readable()).toBe(false);
    await flush();
    expect(errorText('field-f4')).toBe('Esta cifra se puede leer de dos maneras: «1.250» tanto puede ser 1250 como 1,25. Escribe una de las dos para que no haya duda.');
    s.values.value = { ...s.values.value, f4: '1250' };
    await flush();
    expect(errorText('field-f4')).toBeUndefined();
    expect(s.wrapper.findComponent(CustomerForm).vm.readable()).toBe(true);
  });

  it('«Active» unticked goes up as false', async () => {
    const s = await setup({ mode: 'edit' });
    s.wrapper.findComponent(IonCheckbox).vm.$emit('ionChange', { detail: { checked: false } });
    await flush();
    expect(s.form.value.is_active).toBe(false);
  });
});

describe('CustomerForm: language and markup', () => {
  it('speaks Spanish', async () => {
    const s = await setup({ locale: 'es' });
    expect(['name', 'phone', 'email', 'tax_id', 'company_name'].map((id) => s.input(id)!.props('label'))).toEqual([
      'Nombre',
      'Teléfono',
      'Email',
      'NIF/CIF',
      'Empresa',
    ]);
    expect(s.wrapper.get('summary').text()).toBe('Más datos');
    expect(s.country().props('label')).toBe('País');
  });

  it('has no OutfitKit tag, and every control with a fill declares mode="md"', () => {
    expect(source).not.toMatch(/<ok[-]/);
    for (const tag of source.match(/<ion-(input|select|textarea)\b[^>]*>/gs) ?? []) {
      if (/fill=/.test(tag)) expect(tag, tag).toMatch(/mode="md"/);
    }
  });
});

describe('CustomerForm: the contact details that came hidden (BASE-F119)', () => {
  it('in «Edit», an email and a phone the card came without are not in the form; in «Add», they are', async () => {
    const edit = await setup({ mode: 'edit', form: { email: null, phone: null } });
    expect(edit.shownFields()).not.toContain('email');
    expect(edit.shownFields()).not.toContain('phone');
    expect(edit.shownFields()).toContain('tax_id');
    document.body.replaceChildren();
    const add = await setup();
    expect(add.shownFields()).toEqual(expect.arrayContaining(['email', 'phone']));
  });
});
