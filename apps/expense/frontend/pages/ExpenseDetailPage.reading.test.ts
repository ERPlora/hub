import { describe, expect, it } from 'vitest';

import { expenseDetail, expensePage } from '../__tests__/fixtures';
import { flush, mountExpense } from '../__tests__/mount-expense';
import ExpenseDetailPage from './ExpenseDetailPage.vue';

describe('ExpenseDetailPage while its document is being read', () => {
  it('shows the document and its data loading, then fills the form by itself once the reading ends', async () => {
    const reading = expenseDetail({ status: 'reading', supplier_name: '', supplier_tax_id: '', number: '', issue_date: null, total: 0, vat_breakdown: [] });
    const s = await mountExpense(ExpenseDetailPage, {
      path: '/expense/expenses/e1',
      props: { id: 'e1' },
      stubs: { ExpenseDocument: true },
    });
    await s.live();
    await s.result('expense.expense.get', reading, { id: 'e1' });
    await s.result('expense.expense.list', expensePage({ rows: [], total: 0 }), { status: 'to_review', limit: 100, offset: 0 });
    await flush();

    expect(s.wrapper.findComponent({ name: 'ExpenseDocument' }).exists()).toBe(true);
    expect(s.wrapper.text()).toContain('This expense is still being read');
    expect(s.wrapper.find('[data-testid="expense-readonly"] ion-skeleton-text').exists()).toBe(true);
    expect(s.wrapper.find('[data-testid="expense-confirm"]').exists()).toBe(false);

    await s.result('expense.expense.get', expenseDetail({ status: 'to_review' }), { id: 'e1' }, 2);
    await flush();

    expect(s.wrapper.text()).not.toContain('This expense is still being read');
    expect(s.wrapper.find('ion-skeleton-text').exists()).toBe(false);
    expect(s.wrapper.getComponent({ name: 'ExpenseForm' }).props('modelValue')).toMatchObject({ supplier_name: 'Iberdrola', number: 'F-2026-12' });
    expect(s.wrapper.find('[data-testid="expense-confirm"]').exists()).toBe(true);
  });
});
