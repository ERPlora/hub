import { MoneyInput } from '@erplora/ui/components';
import type { DOMWrapper } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import type { TaxLineDraft } from '../lib/expenseDraft';
import { flush, mountExpense } from '../__tests__/mount-expense';
import ExpenseVatLines from './ExpenseVatLines.vue';

async function setup(lines: TaxLineDraft[], errors: Record<string, string> = {}, readonly = false) {
  const mounted = await mountExpense(ExpenseVatLines, { props: { modelValue: lines, errors, readonly } });
  await mounted.live();
  return mounted;
}

function type(input: Omit<DOMWrapper<Element>, 'exists'>, value: string): void {
  (input.element as HTMLElement & { value: string }).value = value;
  input.element.dispatchEvent(new CustomEvent('ionInput', { detail: { value } }));
}

function latest(mounted: Awaited<ReturnType<typeof setup>>): TaxLineDraft[] {
  return mounted.wrapper.emitted('update:modelValue')?.at(-1)?.[0] as TaxLineDraft[];
}

describe('ExpenseVatLines', () => {
  it('works out the VAT of a line from its base and its rate, also at 0 %', async () => {
    const s = await setup([{ base: '', rate: '21', tax: '' }]);
    type(s.wrapper.get('[data-testid="expense-vat-base-0"]'), '121.00');
    await flush();
    expect(latest(s)).toEqual([{ base: '121.00', rate: '21', tax: '25.41' }]);
    await s.wrapper.setProps({ modelValue: latest(s) });
    type(s.wrapper.get('[data-testid="expense-vat-rate-0"]'), '0');
    await flush();
    expect(latest(s)).toEqual([{ base: '121.00', rate: '0', tax: '0.00' }]);
  });

  it('keeps the VAT the person wrote when the base changes', async () => {
    const s = await setup([{ base: '100.00', rate: '21', tax: '21.00' }]);
    type(s.wrapper.get('[data-testid="expense-vat-tax-0"]'), '20.99');
    await flush();
    await s.wrapper.setProps({ modelValue: latest(s) });
    type(s.wrapper.get('[data-testid="expense-vat-base-0"]'), '99.99');
    await flush();
    expect(latest(s)).toEqual([{ base: '99.99', rate: '21', tax: '20.99' }]);
  });

  it('adds a line at 21 % and removes the one asked', async () => {
    const s = await setup([{ base: '100.00', rate: '21', tax: '21.00' }]);
    await s.wrapper.get('[data-testid="expense-vat-add"]').trigger('click');
    expect(latest(s)).toEqual([{ base: '100.00', rate: '21', tax: '21.00' }, { base: '', rate: '21', tax: '' }]);
    await s.wrapper.setProps({ modelValue: latest(s) });
    await s.wrapper.get('[data-testid="expense-vat-remove-0"]').trigger('click');
    expect(latest(s)).toEqual([{ base: '', rate: '21', tax: '' }]);
  });

  it('puts the refusal of a line under its own field and the one of the breakdown above the lines', async () => {
    const s = await setup([{ base: '', rate: '120', tax: '' }], {
      vat_breakdown: 'Add at least one VAT rate.',
      'vat_breakdown.0.base': 'Required.',
      'vat_breakdown.0.rate': 'At most 100.',
      'vat_breakdown.0.tax': 'Not an amount.',
    });
    const [base, tax] = s.wrapper.findAllComponents(MoneyInput);
    expect([base.props('errorText'), tax.props('errorText')]).toEqual(['Required.', 'Not an amount.']);
    const rate = s.wrapper.get('[data-testid="expense-vat-rate-0"]');
    expect((rate.element as HTMLElement & { errorText?: string }).errorText).toBe('At most 100.');
    expect(rate.classes()).toEqual(expect.arrayContaining(['ion-invalid', 'ion-touched']));
    expect(rate.attributes('aria-invalid')).toBe('true');
    expect(s.wrapper.get('[data-testid="expense-vat-error"]').text()).toBe('Add at least one VAT rate.');
  });

  it('only shows the lines of an expense that cannot be changed', async () => {
    const s = await setup([{ base: '100.00', rate: '21', tax: '21.00' }], {}, true);
    expect(s.wrapper.find('[data-testid="expense-vat-add"]').exists()).toBe(false);
    expect(s.wrapper.find('[data-testid="expense-vat-remove-0"]').exists()).toBe(false);
    expect((s.wrapper.get('[data-testid="expense-vat-rate-0"]').element as HTMLElement & { readonly?: boolean }).readonly).toBe(true);
  });
});
