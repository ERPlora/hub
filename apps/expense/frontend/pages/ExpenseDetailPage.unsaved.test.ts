import { AppPage, unsavedOn } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import { expenseDetail } from '../__tests__/fixtures';
import { flush } from '../__tests__/mount-expense';
import { openReview } from '../__tests__/review-page';

type Review = Awaited<ReturnType<typeof openReview>>;

/** Whether leaving the review would ask «Discard changes?» first. */
const holds = (s: Review): boolean => unsavedOn(s.wrapper.findComponent(AppPage).element);

function correctSupplier(s: Review, value: string): void {
  const field = s.wrapper.get('[data-testid="expense-form-supplier"]').element as HTMLElement & { value: string };
  field.value = value;
  field.dispatchEvent(new CustomEvent('ionInput', { detail: { value } }));
}

describe('ExpenseDetailPage: leaving the review of an expense', () => {
  it('holds the screen while a correction is not saved', async () => {
    const s = await openReview();
    expect(holds(s)).toBe(false);
    correctSupplier(s, 'Endesa');
    await flush();
    expect(holds(s)).toBe(true);
  });

  it('holds nothing once a corrected expense is confirmed: the correction went with it', async () => {
    const s = await openReview();
    s.answerBy({
      '/api/expense/expenses/update': [200, expenseDetail({ supplier_name: 'Endesa' })],
      '/api/expense/expenses/confirm': [200, expenseDetail({ supplier_name: 'Endesa', status: 'confirmed', registry_year: 2026, registry_number: 1 })],
    });
    correctSupplier(s, 'Endesa');
    await flush();
    await s.wrapper.get('[data-testid="expense-confirm"]').trigger('click');
    await flush();
    expect(s.wrapper.get('[data-testid="expense-review-complete"]').text()).toContain('All reviewed');
    expect(holds(s)).toBe(false);
  });
});
