import { describe, expect, it } from 'vitest';

import type { TaxLineDraft } from '../lib/expenseDraft';
import { flush, mountExpense } from '../__tests__/mount-expense';
import ExpenseVatLine from './ExpenseVatLine.vue';

const LINE: TaxLineDraft = { base: '', rate: '21', tax: '' };

async function setup(line: TaxLineDraft = LINE, errors: Record<string, string> = {}, readonly = false) {
  const mounted = await mountExpense(ExpenseVatLine, { props: { line, index: 1, errors, readonly } });
  await mounted.live();
  return mounted;
}

function type(field: Element, value: string): void {
  (field as HTMLElement & { value: string }).value = value;
  field.dispatchEvent(new CustomEvent('ionInput', { detail: { value } }));
}

describe('ExpenseVatLine', () => {
  it('works out its VAT as its base is typed', async () => {
    const s = await setup();
    type(s.wrapper.get('[data-testid="expense-vat-base-1"]').element, '9.67');
    await flush();
    expect(s.wrapper.emitted('update:line')?.at(-1)).toEqual([{ base: '9.67', rate: '21', tax: '2.03' }]);
  });

  it('marks its base, rate and VAT with their own refusal', async () => {
    const s = await setup(LINE, { 'vat_breakdown.1.base': 'Enter the base', 'vat_breakdown.1.rate': 'Enter a rate', 'vat_breakdown.0.tax': 'Not this line' });
    const shown = (testid: string) => (s.wrapper.get(`[data-testid="${testid}"]`).element as HTMLElement & { errorText?: string }).errorText;
    expect([shown('expense-vat-base-1'), shown('expense-vat-rate-1'), shown('expense-vat-tax-1')]).toEqual(['Enter the base', 'Enter a rate', undefined]);
    expect(s.wrapper.get('[data-testid="expense-vat-rate-1"]').attributes('aria-invalid')).toBe('true');
  });

  it('asks to be removed, and offers no removal when read-only', async () => {
    const s = await setup();
    await s.wrapper.get('[data-testid="expense-vat-remove-1"]').trigger('click');
    expect(s.wrapper.emitted('remove')).toHaveLength(1);
    const read = await setup(LINE, {}, true);
    expect(read.wrapper.find('[data-testid="expense-vat-remove-1"]').exists()).toBe(false);
  });
});
