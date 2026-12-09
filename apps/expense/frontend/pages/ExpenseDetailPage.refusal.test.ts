import { MoneyInput } from '@erplora/ui/components';
import { toastError } from '@erplora/ui/shell';
import type { DOMWrapper } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import { expenseDetail, expensePage, expenseRow } from '../__tests__/fixtures';
import { flush, mountExpense } from '../__tests__/mount-expense';
import ExpenseDetailPage from './ExpenseDetailPage.vue';

async function setup(detail = expenseDetail()) {
  const mounted = await mountExpense(ExpenseDetailPage, {
    path: `/expense/expenses/${detail.id}`,
    props: { id: detail.id },
    stubs: { ExpenseDocument: true },
  });
  await mounted.live();
  await mounted.result('expense.expense.get', detail, { id: detail.id });
  await mounted.result('expense.expense.list', expensePage({ rows: [expenseRow()], total: 1 }), { status: 'to_review', limit: 100, offset: 0 });
  return mounted;
}

function type(input: Omit<DOMWrapper<Element>, 'exists'>, value: string): void {
  (input.element as HTMLElement & { value: string }).value = value;
  input.element.dispatchEvent(new CustomEvent('ionInput', { detail: { value } }));
}

function refused(fields: Record<string, string>): [number, unknown] {
  return [422, { error: { code: 'invalid_payload', message: 'Check the highlighted details.', fields } }];
}

describe('ExpenseDetailPage refusals', () => {
  it('confirms an invoice without VAT once its one rate is at 0 %', async () => {
    const s = await setup(expenseDetail({ vat_breakdown: [], total: 12100 }));
    s.answerBy({
      '/api/expense/expenses/update': [200, expenseDetail({ vat_breakdown: [{ base: 12100, rate: '0.00', tax: 0 }] })],
      '/api/expense/expenses/confirm': [200, expenseDetail({ status: 'confirmed', registry_year: 2026, registry_number: 1 })],
    });
    await s.wrapper.get('[data-testid="expense-vat-add"]').trigger('click');
    type(s.wrapper.get('[data-testid="expense-vat-base-0"]'), '121.00');
    await flush();
    type(s.wrapper.get('[data-testid="expense-vat-rate-0"]'), '0');
    await flush();
    await s.wrapper.get('[data-testid="expense-confirm"]').trigger('click');
    await flush();
    expect(s.sent()).toContainEqual(expect.objectContaining({
      path: '/api/expense/expenses/update',
      body: expect.objectContaining({ vat_breakdown: [{ base: 12100, rate: '0', tax: 0 }], total: 12100 }),
    }));
    expect(s.sent().map((call) => call.path)).toContain('/api/expense/expenses/confirm');
  });

  it('puts the refusal of a VAT line under its own field', async () => {
    const s = await setup();
    s.answerBy({ '/api/expense/expenses/update': refused({ 'vat_breakdown.0.tax': 'Not an amount.' }) });
    await s.wrapper.get('[data-testid="expense-confirm"]').trigger('click');
    await flush();
    const tax = s.wrapper.findAllComponents(MoneyInput).find((field) => field.props('testid') === 'expense-vat-tax-0');
    expect(tax?.props('errorText')).toBe('Not an amount.');
    expect(toastError).not.toHaveBeenCalled();
  });

  it('says the refusal of a datum the form has no field for, instead of losing it', async () => {
    const s = await setup();
    s.answerBy({ '/api/expense/expenses/update': refused({ supplier_name: 'Required.', 'vat_breakdown.0': 'Not a VAT rate.', id: 'Not an expense.' }) });
    await s.wrapper.get('[data-testid="expense-confirm"]').trigger('click');
    await flush();
    expect(toastError).toHaveBeenCalledWith('Not a VAT rate. Not an expense.');
  });
});
