import { AppPage, unsavedOn } from '@erplora/ui/shell';
import { describe, expect, it, vi } from 'vitest';

import { expenseDetail } from '../__tests__/fixtures';
import { browserAt } from '../../../../base/frontend/__tests__/browser-history';
import { errorFrame, memoryRouter } from '../../../../base/frontend/__tests__/mount-in-shell';
import { raceRemoval } from '../../../../base/frontend/__tests__/removal-race';
import { ACCOUNTANT, flush, mountExpense } from '../__tests__/mount-expense';
import { openReview } from '../__tests__/review-page';
import ExpenseDetailPage from './ExpenseDetailPage.vue';

const mocks = vi.hoisted(() => ({ confirm: vi.fn(async () => true) }));
vi.mock('@erplora/ui/components', async (importOriginal) =>
  (await import('../../../../base/frontend/__tests__/confirm')).componentsConfirmingWith(importOriginal, mocks.confirm),
);

describe('ExpenseDetailPage discard', () => {
  it('goes back to the list of expenses once the expense is discarded', async () => {
    const detail = expenseDetail();
    const mounted = await openReview(detail, []);
    const back = vi.spyOn(mounted.router, 'back');
    mounted.answerBy({ '/api/expense/expenses/discard': [200, { id: detail.id }] });
    await mounted.wrapper.get('[data-testid="expense-discard"]').trigger('click');
    await flush();
    expect(mocks.confirm).toHaveBeenCalledOnce();
    expect(mounted.sent()).toContainEqual(expect.objectContaining({ method: 'POST', path: '/api/expense/expenses/discard', body: { id: detail.id } }));
    expect(mounted.router.currentRoute.value.path).toBe('/expense/expenses');
    expect(back).not.toHaveBeenCalled();
  });

  // Reviewing documents just uploaded, the list is on «All dates» and «To review»: the others, still without a date, only
  // show there.
  it('opened from the list, goes back to it with its period and its filter once the expense is discarded', async () => {
    const detail = expenseDetail();
    const list = '/expense/expenses?period=all&status=to_review';
    const { router } = await browserAt(list, `/expense/expenses/${detail.id}`);
    const mounted = await openReview(detail, [], router);
    mounted.answerBy({ '/api/expense/expenses/discard': [200, { id: detail.id }] });
    await mounted.wrapper.get('[data-testid="expense-discard"]').trigger('click');
    await vi.waitFor(() => expect(router.currentRoute.value.fullPath).toBe(list));
  });

  // The live notice that the expense is gone may arrive before the answer to the discard or on the way back to the
  // list: it is this discard, so the page never says the expense could not be loaded.
  it.each(['notice', 'answer'] as const)('discarded here with the live notice arriving first by the %s, never says it could not be loaded', async (first) => {
    const detail = expenseDetail();
    const mounted = await openReview(detail, []);
    const saidGone = await raceRemoval(first, {
      net: mounted.net,
      root: mounted.wrapper.element,
      saysGone: () => mounted.wrapper.text().includes('The expense could not be loaded'),
      remove: async () => {
        await mounted.wrapper.get('[data-testid="expense-discard"]').trigger('click');
        await flush();
      },
      record: detail.id,
      code: 'not_found',
      answer: { id: detail.id },
      settle: flush,
    });
    expect(mounted.router.currentRoute.value.path).toBe('/expense/expenses');
    expect(saidGone).toBe(false);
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

  // Leaving for the list asks for the correction of the expense under this one, and «Keep editing» stops the way there.
  it('goes back to the expense under it when its correction is kept: the one discarded is not left on screen', async () => {
    const router = memoryRouter();
    await router.push('/expense/expenses/e1');
    const detail = expenseDetail({ id: 'e2' });
    const mounted = await openReview(detail, [], router);
    router.beforeEach((to) => to.path !== '/expense/expenses');
    mounted.answerBy({ '/api/expense/expenses/discard': [200, { id: detail.id }] });
    await mounted.wrapper.get('[data-testid="expense-discard"]').trigger('click');
    await flush();
    expect(router.currentRoute.value.path).toBe('/expense/expenses/e1');
  });

  // A document uploaded by mistake goes without waiting for its reading to end; the reading that comes after does nothing.
  it('discards a document still being read from its review, with the same question, and offers nothing to save or confirm', async () => {
    mocks.confirm.mockClear();
    const detail = expenseDetail({ status: 'reading' });
    const mounted = await openReview(detail, []);
    mounted.answerBy({ '/api/expense/expenses/discard': [200, { id: detail.id }] });
    await flush();
    expect(mounted.wrapper.find('[data-testid="expense-save"]').exists()).toBe(false);
    expect(mounted.wrapper.find('[data-testid="expense-confirm"]').exists()).toBe(false);
    await mounted.wrapper.get('[data-testid="expense-discard"]').trigger('click');
    await flush();
    expect(mocks.confirm).toHaveBeenCalledWith(expect.objectContaining({ title: 'Discard this expense and its document?' }));
    expect(mounted.sent()).toContainEqual(expect.objectContaining({ method: 'POST', path: '/api/expense/expenses/discard', body: { id: detail.id } }));
    expect(mounted.router.currentRoute.value.path).toBe('/expense/expenses');
  });

  it('offers no discard of a document being read to whoever may only see the expenses', async () => {
    const detail = expenseDetail({ status: 'reading' });
    const mounted = await mountExpense(ExpenseDetailPage, { path: `/expense/expenses/${detail.id}`, props: { id: detail.id }, session: ACCOUNTANT, stubs: { ExpenseDocument: true } });
    await mounted.live();
    await mounted.result('expense.expense.get', detail, { id: detail.id });
    await flush();
    expect(mounted.wrapper.text()).toContain('This expense is still being read');
    expect(mounted.wrapper.find('[data-testid="expense-discard"]').exists()).toBe(false);
  });
});
