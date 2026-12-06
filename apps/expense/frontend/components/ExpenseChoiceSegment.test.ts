import { describe, expect, it } from 'vitest';

import { mountExpense } from '../__tests__/mount-expense';
import ExpenseChoiceSegment from './ExpenseChoiceSegment.vue';

describe('ExpenseChoiceSegment', () => {
  it('shows a check on the selected option and emits the other choice', async () => {
    const s = await mountExpense(ExpenseChoiceSegment, {
      props: {
        modelValue: 'invoice',
        label: 'Document type',
        testid: 'expense-form-kind',
        options: [{ value: 'invoice', label: 'Invoice' }, { value: 'receipt', label: 'Receipt' }],
        readonly: false,
      },
    });
    expect(s.wrapper.findAll('[data-testid="expense-choice-selected"]')).toHaveLength(1);
    await s.wrapper.get('[data-testid="expense-form-kind"]').trigger('ionChange', { detail: { value: 'receipt' } });
    expect(s.wrapper.emitted('update:modelValue')?.at(-1)).toEqual(['receipt']);
  });
});
