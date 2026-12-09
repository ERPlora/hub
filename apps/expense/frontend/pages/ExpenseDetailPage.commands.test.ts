import { describe, expect, it } from 'vitest';
import type { Router } from 'vue-router';

import { expenseDetail, expensePage, expenseRow } from '../__tests__/fixtures';
import { flush, mountExpense } from '../__tests__/mount-expense';
import ExpenseDetailPage from './ExpenseDetailPage.vue';

async function setup(detail = expenseDetail(), queue = [expenseRow()], router?: Router) {
  const mounted = await mountExpense(ExpenseDetailPage, {
    path: `/expense/expenses/${detail.id}`,
    props: { id: detail.id },
    stubs: { ExpenseDocument: true },
    router,
  });
  await mounted.live();
  await mounted.result('expense.expense.get', detail, { id: detail.id });
  await mounted.result('expense.expense.list', expensePage({ rows: queue, total: queue.length }), { status: 'to_review', limit: 100, offset: 0 });
  return mounted;
}

describe('ExpenseDetailPage commands', () => {
  it('saves the complete draft through the existing update operation', async () => {
    const s = await setup();
    s.answerBy({ '/api/expense/expenses/update': [200, expenseDetail()] });
    await s.wrapper.get('[data-testid="expense-save"]').trigger('click');
    await flush();
    expect(s.sent()).toContainEqual(expect.objectContaining({
      method: 'POST', path: '/api/expense/expenses/update',
      body: expect.objectContaining({ id: 'e1', supplier_name: 'Iberdrola', total: 12100 }),
    }));
  });

  it('updates before confirming and opens the next expense in the queue', async () => {
    const queue = [expenseRow(), expenseRow({ id: 'e2', file_name: 'next.pdf' })];
    const s = await setup(expenseDetail(), queue);
    s.answerBy({
      '/api/expense/expenses/update': [200, expenseDetail()],
      '/api/expense/expenses/confirm': [200, expenseDetail({ status: 'confirmed', registry_year: 2026, registry_number: 1 })],
    });
    await s.wrapper.get('[data-testid="expense-confirm"]').trigger('click');
    await flush();
    expect(s.sent().map((call) => call.path)).toEqual(expect.arrayContaining(['/api/expense/expenses/update', '/api/expense/expenses/confirm']));
    expect(s.router.currentRoute.value.path).toBe('/expense/expenses/e2');
  });

  it('shows the completed queue with its confirmed total after the last one', async () => {
    const s = await setup();
    s.answerBy({
      '/api/expense/expenses/update': [200, expenseDetail()],
      '/api/expense/expenses/confirm': [200, expenseDetail({ status: 'confirmed', registry_year: 2026, registry_number: 1 })],
    });
    await s.wrapper.get('[data-testid="expense-confirm"]').trigger('click');
    await flush();
    expect(s.wrapper.get('[data-testid="expense-review-complete"]').text()).toContain('All reviewed');
    expect(s.wrapper.get('[data-testid="expense-review-complete"]').text()).toContain('€121.00');
    for (const action of ['expense-confirm', 'expense-save', 'expense-discard', 'expense-mark-paid', 'expense-edit']) {
      expect(s.wrapper.find(`[data-testid="${action}"]`).exists(), action).toBe(false);
    }
  });

  it('keeps all three confirmations in the batch summary across page navigation', async () => {
    const ids = ['e1', 'e2', 'e3'];
    let s = await setup(expenseDetail(), ids.map((id) => expenseRow({ id })));
    for (const [index, id] of ids.entries()) {
      const confirmed = expenseDetail({ id, status: 'confirmed', registry_year: 2026, registry_number: index + 1 });
      s.answerBy({
        '/api/expense/expenses/update': [200, expenseDetail({ id })],
        '/api/expense/expenses/confirm': [200, confirmed],
      });
      await s.wrapper.get('[data-testid="expense-confirm"]').trigger('click');
      await flush();
      if (index === ids.length - 1) break;
      const router = s.router;
      s.wrapper.unmount();
      const next = ids[index + 1];
      s = await setup(expenseDetail({ id: next }), ids.slice(index + 1).map((rowId) => expenseRow({ id: rowId })), router);
    }
    const complete = s.wrapper.get('[data-testid="expense-review-complete"]').text();
    expect(complete).toContain('3 expenses registered');
    expect(complete).toContain('€363.00');
    expect(complete).toContain('€63.00');
  });

  it('counts as input VAT in the batch summary only what the invoices carry, never a receipt', async () => {
    const batch = [{ id: 'e1', kind: 'invoice' }, { id: 'e2', kind: 'receipt' }, { id: 'e3', kind: 'invoice' }] as const;
    let s = await setup(expenseDetail(), batch.map(({ id }) => expenseRow({ id })));
    for (const [index, { id, kind }] of batch.entries()) {
      const confirmed = expenseDetail({ id, kind, status: 'confirmed', registry_year: 2026, registry_number: index + 1 });
      s.answerBy({
        '/api/expense/expenses/update': [200, expenseDetail({ id })],
        '/api/expense/expenses/confirm': [200, confirmed],
      });
      await s.wrapper.get('[data-testid="expense-confirm"]').trigger('click');
      await flush();
      if (index === batch.length - 1) break;
      const router = s.router;
      s.wrapper.unmount();
      s = await setup(expenseDetail({ id: batch[index + 1].id }), batch.slice(index + 1).map((row) => expenseRow({ id: row.id })), router);
    }
    const complete = s.wrapper.get('[data-testid="expense-review-complete"]').text();
    expect(complete).toContain('€363.00');
    expect(complete).toContain('Input VAT €42.00');
  });

  it('marks a confirmed unpaid expense as paid while keeping its readable detail', async () => {
    const s = await setup(expenseDetail({ status: 'confirmed', paid: false, registry_year: 2026, registry_number: 8 }), []);
    expect(s.wrapper.find('[data-testid="expense-confirm"]').exists()).toBe(false);
    expect(s.wrapper.find('[data-testid="expense-discard"]').exists()).toBe(false);
    expect(s.wrapper.findComponent({ name: 'ExpenseForm' }).exists()).toBe(false);
    expect(s.wrapper.getComponent({ name: 'ExpenseReadonly' }).props('expense')).toMatchObject({ status: 'confirmed' });
    expect(s.wrapper.get('[data-testid="expense-registry"]').text()).toContain('2026-8');
    s.answerBy({ '/api/expense/expenses/mark_paid': [200, expenseDetail({ status: 'confirmed', paid: true })] });
    await s.wrapper.get('[data-testid="expense-mark-paid"]').trigger('click');
    await flush();
    expect(s.sent()).toContainEqual(expect.objectContaining({ path: '/api/expense/expenses/mark_paid', body: { id: 'e1' } }));
  });

  it('edits and cancels a confirmed expense without sending anything', async () => {
    const s = await setup(expenseDetail({ status: 'confirmed', registry_year: 2026, registry_number: 8 }), []);
    await s.wrapper.get('[data-testid="expense-edit"]').trigger('click');
    expect(s.wrapper.find('[data-testid="expense-form"]').exists()).toBe(true);
    expect(s.wrapper.find('[data-testid="expense-edit"]').exists()).toBe(false);
    await s.wrapper.get('[data-testid="expense-cancel-edit"]').trigger('click');
    expect(s.wrapper.findComponent({ name: 'ExpenseForm' }).exists()).toBe(false);
    expect(s.wrapper.find('[data-testid="expense-readonly"]').exists()).toBe(true);
    expect(s.sent().filter((call) => call.path === '/api/expense/expenses/update')).toHaveLength(0);
  });

  it('saves a confirmed correction, keeps its register and returns to the readable detail', async () => {
    const confirmed = expenseDetail({ status: 'confirmed', registry_year: 2026, registry_number: 8 });
    const s = await setup(confirmed, []);
    s.answerBy({ '/api/expense/expenses/update': [200, expenseDetail({ status: 'confirmed', supplier_name: 'Corrected', registry_year: 2026, registry_number: 8 })] });
    await s.wrapper.get('[data-testid="expense-edit"]').trigger('click');
    await s.wrapper.get('[data-testid="expense-save"]').trigger('click');
    await flush();
    expect(s.sent()).toContainEqual(expect.objectContaining({
      method: 'POST', path: '/api/expense/expenses/update', body: expect.objectContaining({ id: 'e1', total: 12100 }),
    }));
    expect(s.wrapper.findComponent({ name: 'ExpenseReadonly' }).props('expense')).toMatchObject({ supplier_name: 'Corrected', registry_number: 8 });
    expect(s.wrapper.find('[data-testid="expense-save"]').exists()).toBe(false);
  });

  it('shows server errors when a confirmed correction is refused', async () => {
    const s = await setup(expenseDetail({ status: 'confirmed' }), []);
    s.answerBy({ '/api/expense/expenses/update': [422, { error: { code: 'invalid_payload', message: 'Missing', fields: { supplier_name: 'Fill this in' } } }] });
    await s.wrapper.get('[data-testid="expense-edit"]').trigger('click');
    await s.wrapper.get('[data-testid="expense-save"]').trigger('click');
    await flush();
    expect(s.wrapper.getComponent({ name: 'ExpenseForm' }).props('errors')).toMatchObject({ supplier_name: 'Fill this in' });
  });

  it('puts the refusal of an emptied number under that field of a confirmed expense', async () => {
    const s = await setup(expenseDetail({ status: 'confirmed', registry_year: 2026, registry_number: 8 }), []);
    s.answerBy({ '/api/expense/expenses/update': [422, { error: { code: 'invalid_payload', message: 'Missing', fields: { number: 'Fill this in' } } }] });
    await s.wrapper.get('[data-testid="expense-edit"]').trigger('click');
    s.wrapper.get('[data-testid="expense-form-number"]').element.dispatchEvent(new CustomEvent('ionInput', { detail: { value: '' } }));
    await s.wrapper.get('[data-testid="expense-save"]').trigger('click');
    await flush();
    expect(s.sent()).toContainEqual(expect.objectContaining({ path: '/api/expense/expenses/update', body: expect.objectContaining({ number: '' }) }));
    const number = s.wrapper.get('[data-testid="expense-form-number"]');
    expect((number.element as HTMLElement & { errorText?: string }).errorText).toBe('Fill this in');
    expect(number.classes()).toEqual(expect.arrayContaining(['ion-invalid', 'ion-touched']));
  });

  it('maps a 422 refusal to the form fields, each until its field changes', async () => {
    const s = await setup();
    s.answerBy({
      '/api/expense/expenses/update': [422, { error: { code: 'invalid_payload', message: 'Missing', fields: { supplier_name: 'Fill this in' } } }],
    });
    await s.wrapper.get('[data-testid="expense-save"]').trigger('click');
    await flush();
    expect(s.wrapper.getComponent({ name: 'ExpenseForm' }).props('errors')).toMatchObject({ supplier_name: 'Fill this in' });

    s.wrapper.get('[data-testid="expense-form-supplier"]').element.dispatchEvent(new Event('input', { bubbles: true }));
    await flush();
    expect(s.wrapper.getComponent({ name: 'ExpenseForm' }).props('errors')).toEqual({});
  });
});
