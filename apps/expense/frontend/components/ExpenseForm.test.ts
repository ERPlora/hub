import { DateField, InlineFeedback, MoneyInput, type FormModalError } from '@erplora/ui/components';
import type { DOMWrapper } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import { expenseDetail } from '../__tests__/fixtures';
import { draftOf, type ExpenseDraft } from '../lib/expenseDraft';
import { flush, mountExpense } from '../__tests__/mount-expense';
import ExpenseChoiceSegment from './ExpenseChoiceSegment.vue';
import ExpenseForm from './ExpenseForm.vue';

async function setup(fields: Parameters<typeof expenseDetail>[0] = {}, errors: Record<string, string> = {}, locale: 'en' | 'es' = 'en') {
  const error: FormModalError | null = Object.keys(errors).length ? { message: 'Check the marked data.', code: 'invalid_payload', fields: errors } : null;
  const mounted = await mountExpense(ExpenseForm, {
    locale,
    props: {
      modelValue: draftOf(expenseDetail(fields), locale, { currency: 'EUR', decimals: 2 }),
      error,
      readonly: false,
    },
  });
  await mounted.live();
  return mounted;
}

function type(input: Omit<DOMWrapper<Element>, 'exists'>, value: string): void {
  (input.element as HTMLElement & { value: string }).value = value;
  input.element.dispatchEvent(new CustomEvent('ionInput', { detail: { value } }));
}

function latestDraft(mounted: Awaited<ReturnType<typeof setup>>): ExpenseDraft {
  return mounted.wrapper.emitted('update:modelValue')?.at(-1)?.[0] as ExpenseDraft;
}

describe('ExpenseForm', () => {
  it('edits every expense field with the shared date and money controls', async () => {
    const s = await setup();
    expect(s.wrapper.findAllComponents(MoneyInput).length).toBeGreaterThanOrEqual(4);
    expect(s.wrapper.findAllComponents(DateField)).toHaveLength(2);
    expect(s.wrapper.findAllComponents({ name: 'IonInput' }).some((input) => input.props('label') === 'VAT %')).toBe(true);
    expect(s.wrapper.findAllComponents({ name: 'IonInput' }).some((input) => input.props('label') === 'Withholding %')).toBe(true);
    expect((s.wrapper.get('[data-testid="expense-form-kind"]').element as HTMLElement & { value?: string }).value).toBe('invoice');
    expect((s.wrapper.get('[data-testid="expense-form-supplier"]').element as HTMLElement & { value?: string }).value).toBe('Iberdrola');
    type(s.wrapper.get('[data-testid="expense-form-supplier"]'), 'New supplier');
    await flush();
    expect(latestDraft(s)).toMatchObject({ supplier_name: 'New supplier' });
  });

  it('uses a short withholding label in Spanish too', async () => {
    const s = await setup({}, {}, 'es');
    expect(s.wrapper.findAllComponents({ name: 'IonInput' }).some((input) => input.props('label') === '% retención')).toBe(true);
  });

  // A tablet held upright cut «Número de factura (opcional)» in its half of the row: the label stays short and a
  // receipt says under the field that its number is optional.
  it('the number keeps a short label, and a receipt says under it that the number is optional, in English and in Spanish', async () => {
    const numberOf = async (kind: 'invoice' | 'receipt', locale: 'en' | 'es') => {
      const s = await setup({ kind }, {}, locale);
      const field = s.wrapper.get('[data-testid="expense-form-number"]').element as HTMLElement & { label?: string; helperText?: string };
      return [field.label, field.helperText];
    };
    expect(await numberOf('receipt', 'en')).toEqual(['Invoice number', 'Optional']);
    expect(await numberOf('invoice', 'en')).toEqual(['Invoice number', undefined]);
    expect(await numberOf('receipt', 'es')).toEqual(['Número de factura', 'Opcional']);
    expect(await numberOf('invoice', 'es')).toEqual(['Número de factura', undefined]);
  });

  it('takes the withholding % in a text field with the decimal keyboard, as typed with a comma', async () => {
    const s = await setup({}, {}, 'es');
    const rate = s.wrapper.get('[data-testid="expense-form-withholding-rate"]');
    expect([(rate.element as HTMLElement & { type?: string }).type, (rate.element as HTMLElement & { inputmode?: string }).inputmode]).toEqual(['text', 'decimal']);
    type(rate, '7,5');
    await flush();
    expect(latestDraft(s)).toMatchObject({ withholding_rate: '7,5' });
  });

  it('adds and removes VAT lines', async () => {
    const s = await setup();
    await s.wrapper.get('[data-testid="expense-vat-add"]').trigger('click');
    expect(latestDraft(s).vat_breakdown).toHaveLength(2);
    await s.wrapper.get('[data-testid="expense-vat-remove-0"]').trigger('click');
    expect(latestDraft(s).vat_breakdown).toHaveLength(1);
  });

  it('shows an inline sum warning without blocking the form', async () => {
    const s = await setup();
    type(s.wrapper.get('[data-testid="expense-form-total"]'), '999.00');
    await flush();
    const notice = s.wrapper.getComponent(InlineFeedback);
    expect(notice.props('heading')).toBe('The total does not add up');
    expect(notice.text()).toContain('€121.00');
  });

  // A document that could not be read opened with a total of 0,00 that its lines never moved, and the form said
  // «El total no cuadra» although confirming works the total out from the lines.
  it('works the total out from the VAT lines less the withholding while it is not typed by hand, without a warning', async () => {
    const s = await setup({ vat_breakdown: [], total: 0 }, {}, 'es');
    await s.wrapper.get('[data-testid="expense-vat-add"]').trigger('click');
    type(s.wrapper.get('[data-testid="expense-vat-base-0"]'), '200');
    await flush();
    type(s.wrapper.get('[data-testid="expense-vat-rate-0"]'), '10');
    await flush();
    await s.wrapper.get('[data-testid="expense-vat-add"]').trigger('click');
    type(s.wrapper.get('[data-testid="expense-vat-base-1"]'), '50');
    await flush();
    expect(latestDraft(s).total).toBe('280,50');
    expect((s.wrapper.get('[data-testid="expense-form-total"]').element as HTMLElement & { value?: string }).value).toBe('280,50');
    expect(s.wrapper.text()).not.toContain('El total no cuadra');
    type(s.wrapper.get('[data-testid="expense-form-withholding-amount"]'), '22,50');
    await flush();
    expect(latestDraft(s).total).toBe('258,00');
    await s.wrapper.get('[data-testid="expense-vat-remove-0"]').trigger('click');
    expect(latestDraft(s).total).toBe('38,00');
    expect(s.wrapper.text()).not.toContain('El total no cuadra');
  });

  it('keeps a total typed by hand when the lines change after, and warns while they do not add up to it', async () => {
    const s = await setup({}, {}, 'es');
    type(s.wrapper.get('[data-testid="expense-vat-base-0"]'), '200');
    await flush();
    expect(latestDraft(s).total).toBe('242,00');
    type(s.wrapper.get('[data-testid="expense-form-total"]'), '250,00');
    await flush();
    type(s.wrapper.get('[data-testid="expense-vat-base-0"]'), '210');
    await flush();
    expect(latestDraft(s).total).toBe('250,00');
    expect(s.wrapper.getComponent(InlineFeedback).text()).toContain('254,10');
  });

  // Taking the only line away kept its total, and a line added after it took that total for one typed by hand: it
  // stayed put and the form said «El total no cuadra».
  it('follows a VAT line added after the only one was taken away, while nobody typed the total', async () => {
    const s = await setup({}, {}, 'es');
    type(s.wrapper.get('[data-testid="expense-vat-base-0"]'), '200');
    await flush();
    await s.wrapper.get('[data-testid="expense-vat-remove-0"]').trigger('click');
    await flush();
    expect(latestDraft(s).total).toBe('242,00');
    await s.wrapper.get('[data-testid="expense-vat-add"]').trigger('click');
    type(s.wrapper.get('[data-testid="expense-vat-base-0"]'), '300');
    await flush();
    expect(latestDraft(s).total).toBe('363,00');
    expect(s.wrapper.text()).not.toContain('El total no cuadra');
  });

  it('keeps the total of a receipt typed before its VAT lines', async () => {
    const s = await setup({ kind: 'receipt', vat_breakdown: [], total: 0 }, {}, 'es');
    type(s.wrapper.get('[data-testid="expense-form-total"]'), '15,00');
    await flush();
    await s.wrapper.get('[data-testid="expense-vat-add"]').trigger('click');
    expect(latestDraft(s).total).toBe('15,00');
  });

  it('puts server field errors beside their controls', async () => {
    const errors = {
      supplier_name: 'Required', supplier_tax_id: 'Invalid tax ID', number: 'Required',
      issue_date: 'Invalid date', vat_breakdown: 'Add a VAT line', withholding_rate: 'Invalid rate',
      category: 'Choose a category', kind: 'Choose a document type', paid: 'Choose a payment state',
    };
    const s = await setup({}, errors);
    for (const [testid, message] of [
      ['expense-form-supplier', 'Required'], ['expense-form-tax-id', 'Invalid tax ID'],
      ['expense-form-number', 'Required'], ['expense-form-withholding-rate', 'Invalid rate'],
      ['expense-form-category', 'Choose a category'],
    ]) {
      const field = s.wrapper.get(`[data-testid="${testid}"]`);
      expect((field.element as HTMLElement & { errorText?: string }).errorText).toBe(message);
      expect(field.classes()).toEqual(expect.arrayContaining(['ion-invalid', 'ion-touched']));
      expect(field.attributes('aria-invalid')).toBe('true');
    }
    expect(s.wrapper.text()).toContain('Add a VAT line');
    // A choice has no field to say its reason under: the page says it in a toast.
    for (const message of ['Choose a document type', 'Choose a payment state']) expect(s.wrapper.text()).not.toContain(message);
  });

  it('puts the refusal of a VAT line beside its base, its rate and its VAT', async () => {
    const s = await setup({}, { 'vat_breakdown.0.base': 'Enter the base', 'vat_breakdown.0.rate': 'Enter a rate', 'vat_breakdown.0.tax': 'Enter a whole number.' });
    const rate = s.wrapper.findAllComponents({ name: 'IonInput' }).find((input) => input.props('label') === 'VAT %')!;
    for (const [field, message] of [
      [s.wrapper.get('[data-testid="expense-vat-base-0"]').element, 'Enter the base'],
      [rate.element, 'Enter a rate'],
      [s.wrapper.get('[data-testid="expense-vat-tax-0"]').element, 'Enter a whole number.'],
    ] as const) {
      expect((field as HTMLElement & { errorText?: string }).errorText).toBe(message);
      expect([...field.classList]).toEqual(expect.arrayContaining(['ion-invalid', 'ion-touched']));
    }
  });

  it('works the VAT of a new line out from its base and rate until it is typed by hand', async () => {
    const s = await setup({ vat_breakdown: [] });
    await s.wrapper.get('[data-testid="expense-vat-add"]').trigger('click');
    type(s.wrapper.get('[data-testid="expense-vat-base-0"]'), '9.67');
    await flush();
    expect(latestDraft(s).vat_breakdown).toEqual([{ base: '9.67', rate: '21', tax: '2.03' }]);
    type(s.wrapper.get('[data-testid="expense-vat-rate-0"]'), '0');
    await flush();
    expect(latestDraft(s).vat_breakdown).toEqual([{ base: '9.67', rate: '0', tax: '0.00' }]);
    expect((s.wrapper.get('[data-testid="expense-vat-tax-0"]').element as HTMLElement & { value?: string }).value).toBe('0.00');
    type(s.wrapper.get('[data-testid="expense-vat-tax-0"]'), '1.00');
    await flush();
    type(s.wrapper.get('[data-testid="expense-vat-base-0"]'), '20');
    await flush();
    expect(latestDraft(s).vat_breakdown).toEqual([{ base: '20', rate: '0', tax: '1.00' }]);
  });

  it('keeps a confirmed expense read-only', async () => {
    const s = await setup({ status: 'confirmed' });
    await s.wrapper.setProps({ readonly: true });
    expect((s.wrapper.get('[data-testid="expense-form-supplier"]').element as HTMLElement & { readonly?: boolean }).readonly).toBe(true);
    expect(s.wrapper.find('[data-testid="expense-vat-add"]').exists()).toBe(false);
  });

  it('offers the payment as «Pagada» or «Pendiente», never as «Sí»', async () => {
    const s = await setup({}, {}, 'es');
    const payment = s.wrapper.findAllComponents(ExpenseChoiceSegment).find((segment) => segment.props('testid') === 'expense-form-paid');
    expect(payment?.props('label')).toBe('Pago');
    expect(payment?.props('options')).toEqual([{ value: 'true', label: 'Pagada' }, { value: 'false', label: 'Pendiente' }]);
  });

  it('marks the selected kind and payment with a check, not only with colour', async () => {
    const s = await setup();
    expect(s.wrapper.findAll('[data-testid="expense-choice-selected"]')).toHaveLength(2);
    await s.wrapper.get('[data-testid="expense-form-kind"]').trigger('ionChange', { detail: { value: 'receipt' } });
    await s.wrapper.get('[data-testid="expense-form-paid"]').trigger('ionChange', { detail: { value: 'true' } });
    expect(latestDraft(s)).toMatchObject({ kind: 'receipt', paid: true });
    expect(s.wrapper.findAll('[data-testid="expense-choice-selected"]')).toHaveLength(2);
  });
});
