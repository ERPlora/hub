import { AppPage, unsavedOn } from '@erplora/ui/shell';
import { describe, expect, it, vi } from 'vitest';

import { expenseDetail } from '../__tests__/fixtures';
import { flush } from '../__tests__/mount-expense';
import { openReview } from '../__tests__/review-page';

const mocks = vi.hoisted(() => ({ confirm: vi.fn(async () => true) }));
vi.mock('@erplora/ui/components', async (importOriginal) =>
  (await import('../../../../base/frontend/__tests__/confirm')).componentsConfirmingWith(importOriginal, mocks.confirm),
);

describe('ExpenseDetailPage discard', () => {
  it('goes back to the list of expenses once the expense is discarded', async () => {
    const detail = expenseDetail();
    const mounted = await openReview(detail, []);
    mounted.answerBy({ '/api/expense/expenses/discard': [200, { id: detail.id }] });
    await mounted.wrapper.get('[data-testid="expense-discard"]').trigger('click');
    await flush();
    expect(mocks.confirm).toHaveBeenCalledOnce();
    expect(mounted.sent()).toContainEqual(expect.objectContaining({ method: 'POST', path: '/api/expense/expenses/discard', body: { id: detail.id } }));
    expect(mounted.router.currentRoute.value.path).toBe('/expense/expenses');
  });

  it('leaves for the list without a second question when a correction was typed: the one question was answered', async () => {
    mocks.confirm.mockClear();
    const detail = expenseDetail();
    const mounted = await openReview(detail, []);
    mounted.answerBy({ '/api/expense/expenses/discard': [200, { id: detail.id }] });
    const supplier = mounted.wrapper.get('[data-testid="expense-form-supplier"]').element as HTMLElement & { value: string };
    supplier.value = 'Endesa';
    supplier.dispatchEvent(new CustomEvent('ionInput', { detail: { value: 'Endesa' } }));
    await flush();
    const page = mounted.wrapper.findComponent(AppPage).element;
    expect(unsavedOn(page)).toBe(true);
    const heldOnLeaving: boolean[] = [];
    const leaving = vi.spyOn(mounted.router, 'replace').mockImplementation(async () => {
      heldOnLeaving.push(unsavedOn(page));
    });
    await mounted.wrapper.get('[data-testid="expense-discard"]').trigger('click');
    await flush();
    expect(mocks.confirm).toHaveBeenCalledOnce();
    expect(leaving).toHaveBeenCalledWith('/expense/expenses');
    expect(heldOnLeaving).toEqual([false]);
  });
});
