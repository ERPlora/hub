import { AppPage, unsavedOn } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import { itReleasesOnLeave, pageEnters, pageLeft } from '../../../../base/frontend/__tests__/page-view';
import { itKeepsWhatIsTypedWhileSaving } from '../../../../base/frontend/__tests__/typed-while-saving';
import { expenseDetail, expenseRow } from '../__tests__/fixtures';
import { flush, ionValue } from '../__tests__/mount-expense';
import { openReview } from '../__tests__/review-page';
import type { ExpenseDetail } from '../operations/expense';

type Review = Awaited<ReturnType<typeof openReview>>;

/** Whether leaving the review would ask «Discard changes?» first. */
const holds = (s: Review): boolean => unsavedOn(s.wrapper.findComponent(AppPage).element);

const field = (s: Review, name: string) => s.wrapper.get(`[data-testid="expense-form-${name}"]`).element as HTMLElement & { value: string };
const correctSupplier = (s: Review, value: string) => ionValue(field(s, 'supplier'), value, 'ionInput');
const press = (s: Review, button: string) => s.wrapper.get(`[data-testid="expense-${button}"]`).trigger('click');
const CONFIRMED = expenseDetail({ status: 'confirmed', registry_year: 2026, registry_number: 1 });

describe('ExpenseDetailPage: leaving the review of an expense', () => {
  it('holds the screen while a correction is not saved', async () => {
    const s = await openReview();
    expect(holds(s)).toBe(false);
    await correctSupplier(s, 'Endesa');
    expect(holds(s)).toBe(true);
  });

  it('holds nothing once a corrected expense is confirmed: the correction went with it', async () => {
    const s = await openReview();
    s.answerBy({
      '/api/expense/expenses/update': [200, expenseDetail({ supplier_name: 'Endesa' })],
      '/api/expense/expenses/confirm': [200, expenseDetail({ supplier_name: 'Endesa', status: 'confirmed', registry_year: 2026, registry_number: 1 })],
    });
    await correctSupplier(s, 'Endesa');
    await s.wrapper.get('[data-testid="expense-confirm"]').trigger('click');
    await flush();
    expect(s.wrapper.get('[data-testid="expense-review-complete"]').text()).toContain('All reviewed');
    expect(holds(s)).toBe(false);
  });

  /** A correction saved while the number is typed; `edit` opens the form of an expense already confirmed. */
  async function savingWhileTyping(detail: ExpenseDetail, edit = false) {
    const s = await openReview(detail);
    if (edit) await press(s, 'edit');
    await correctSupplier(s, 'Endesa');
    const saved = { ...detail, supplier_name: 'Endesa' };
    return {
      ...s,
      answer: saved,
      save: () => press(s, 'save'),
      type: () => ionValue(field(s, 'number'), 'F-2026-77', 'ionInput'),
      live: () => s.result('expense.expense.get', saved, { id: detail.id }, 2),
      shown: () => [field(s, 'supplier').value, field(s, 'number').value],
      typed: ['Endesa', 'F-2026-77'],
    };
  }

  itReleasesOnLeave(async () => {
    const s = await openReview();
    return { ...s, change: () => correctSupplier(s, 'Endesa'), shown: () => field(s, 'supplier').value };
  }, 'a correction discarded on the way out is gone when the expense is opened again');

  itReleasesOnLeave(async () => {
    const s = await openReview(CONFIRMED);
    const change = async () => {
      await press(s, 'edit');
      await correctSupplier(s, 'Endesa');
    };
    // To read, with «Edit» on the bar, as it opens.
    return { ...s, change, shown: () => s.wrapper.find('[data-testid="expense-edit"]').exists() };
  }, 'a confirmed expense whose edit was discarded on the way out opens again to read');

  it('a correction on its way as the page is left is kept: opened again, the expense shows it saved', async () => {
    const s = await openReview();
    let update!: (response: Response) => void;
    s.answerBy({ '/api/expense/expenses/update': () => new Promise<Response>((resolve) => (update = resolve)) });
    await correctSupplier(s, 'Endesa');
    await press(s, 'save');
    await flush();
    await s.router.push('/tax/settings');
    pageLeft(s.wrapper);
    update(Response.json(expenseDetail({ supplier_name: 'Endesa' })));
    await flush();
    await s.router.push('/expense/expenses/e1');
    pageEnters(s.wrapper);
    await flush();
    expect([field(s, 'supplier').value, holds(s)]).toEqual(['Endesa', false]);
  });

  it('a correction not saved stays when the queue moves to the next expense and back: the arrow asks nothing', async () => {
    const s = await openReview(expenseDetail(), [expenseRow(), expenseRow({ id: 'e2', file_name: 'next.pdf' })]);
    await correctSupplier(s, 'Endesa');
    await press(s, 'review-next');
    await flush();
    expect(s.router.currentRoute.value.path).toBe('/expense/expenses/e2');
    pageLeft(s.wrapper);
    await s.router.push('/expense/expenses/e1');
    pageEnters(s.wrapper);
    await flush();
    expect([field(s, 'supplier').value, holds(s)]).toEqual(['Endesa', true]);
  });

  // The expense on top leaves, to another app or to the list; Ionic tells the one under it nothing.
  it.each(['/tax/settings', '/expense/expenses'])(
    'a correction left under the next expense of the queue is gone once that one is left for %s: leaving asked and it was discarded',
    async (away) => {
      const s = await openReview(expenseDetail(), [expenseRow(), expenseRow({ id: 'e2', file_name: 'next.pdf' })]);
      const saved = field(s, 'supplier').value;
      await correctSupplier(s, 'Endesa');
      await press(s, 'review-next');
      await flush();
      pageLeft(s.wrapper);
      await s.router.push(away);
      await flush();
      await s.router.push('/expense/expenses/e1');
      pageEnters(s.wrapper);
      await flush();
      expect([field(s, 'supplier').value, holds(s)]).toEqual([saved, false]);
    },
  );

  itKeepsWhatIsTypedWhileSaving(() => savingWhileTyping(expenseDetail({ number: '' })));
  itKeepsWhatIsTypedWhileSaving(() => savingWhileTyping(CONFIRMED, true), 'the edit of a confirmed expense stays open with what is typed while saving');

  it('what is typed while confirming, when it is refused, is still unsaved', async () => {
    const s = await openReview();
    let update!: (response: Response) => void;
    s.answerBy({
      '/api/expense/expenses/update': () => new Promise<Response>((resolve) => (update = resolve)),
      '/api/expense/expenses/confirm': [409, { error: { code: 'expense.reading', message: 'Still being read.' } }],
    });
    await press(s, 'confirm');
    await flush();
    await ionValue(field(s, 'number'), 'F-2026-77', 'ionInput');
    update(Response.json(expenseDetail()));
    await flush();
    await flush();
    expect([field(s, 'number').value, holds(s)]).toEqual(['F-2026-77', true]);
    await s.result('expense.expense.get', expenseDetail(), { id: 'e1' }, 2);
    expect(field(s, 'number').value).toBe('F-2026-77');
  });
});
