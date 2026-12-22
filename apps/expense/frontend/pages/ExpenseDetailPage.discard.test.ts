import { AppPage, unsavedOn } from '@erplora/ui/shell';
import { describe, expect, it, vi } from 'vitest';

import { expenseDetail } from '../__tests__/fixtures';
import { errorFrame } from '../../../../base/frontend/__tests__/mount-in-shell';
import { saidMeanwhile } from '../../../../base/frontend/__tests__/said-meanwhile';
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

  // The live notice that the expense is gone may arrive before the answer to the discard or on the way back to the
  // list: it is this discard, so the page never says the expense could not be loaded.
  it.each(['notice', 'answer'] as const)('discarded here with the live notice arriving first by the %s, never says it could not be loaded', async (first) => {
    const detail = expenseDetail();
    const mounted = await openReview(detail, []);
    const said = saidMeanwhile(() => mounted.wrapper.text().includes('The expense could not be loaded'), mounted.wrapper.element);
    const notice = async () => {
      mounted.net.lastStream().push(errorFrame(mounted.subId('expense.expense.get', { id: detail.id }), 'not_found'));
      await flush();
      said();
    };
    let answer!: (response: Response) => void;
    mounted.net.onApi(() => new Promise<Response>((resolve) => (answer = resolve)));
    await mounted.wrapper.get('[data-testid="expense-discard"]').trigger('click');
    await flush();
    if (first === 'notice') await notice();
    answer(Response.json({ id: detail.id }));
    await flush();
    said();
    if (first === 'answer') await notice();
    expect(mounted.router.currentRoute.value.path).toBe('/expense/expenses');
    expect(said()).toBe(false);
  });

  it('while discarding here, a failure that is not «the expense is gone» is still said', async () => {
    const detail = expenseDetail();
    const mounted = await openReview(detail, []);
    mounted.net.onApi(() => new Promise<Response>(() => {}));
    await mounted.wrapper.get('[data-testid="expense-discard"]').trigger('click');
    await flush();
    mounted.net.lastStream().push(errorFrame(mounted.subId('expense.expense.get', { id: detail.id }), 'internal_error'));
    await flush();
    expect(mounted.wrapper.text()).toContain('The expense could not be loaded');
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
