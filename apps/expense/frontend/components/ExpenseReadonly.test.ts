import { describe, expect, it } from 'vitest';

import { expenseDetail } from '../__tests__/fixtures';
import { mountExpense } from '../__tests__/mount-expense';
import ExpenseReadonly from './ExpenseReadonly.vue';

describe('ExpenseReadonly', () => {
  it('shows every expense value as readable text without form controls', async () => {
    const s = await mountExpense(ExpenseReadonly, {
      props: { expense: expenseDetail({ status: 'confirmed', withholding_rate: '15.00', withholding_amount: 1500, total: 10600 }) },
    });
    await s.live();

    expect(s.wrapper.findAll('ion-input, ion-select, ion-segment, input, select').length).toBe(0);
    for (const label of ['Document type', 'Supplier', 'Supplier tax ID', 'Invoice number', 'Date', 'Category', 'VAT rates', 'Total', 'Payment']) {
      expect(s.wrapper.text()).toContain(label);
    }
    expect(s.wrapper.get('[data-testid="expense-readonly-total"]').text()).toContain('€106.00');
    expect(s.wrapper.get('[data-testid="expense-readonly-withholding"]').text()).toContain('15.00');
    expect(s.wrapper.get('[data-testid="expense-readonly-payment"]').text()).toContain('Pending');
  });
});
