import { InlineFeedback } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';

import { expenseDetail } from '../__tests__/fixtures';
import { mountExpense } from '../__tests__/mount-expense';
import ExpenseNotices from './ExpenseNotices.vue';

describe('ExpenseNotices', () => {
  it.each([
    ['quota', 'No AI readings left this month'],
    ['unsupported', 'This document type cannot be read'],
    ['too_large', 'The document is too large to read'],
    ['unreadable', 'We could not find invoice data in this document. You can fill it in by hand.'],
    ['unavailable', 'The assistant did not answer'],
  ] as const)('explains %s with a way forward', async (failure, heading) => {
    const mounted = await mountExpense(ExpenseNotices, { props: { expense: expenseDetail({ reading_failure: failure }) } });
    const notices = mounted.wrapper.findAllComponents(InlineFeedback);
    expect(notices[0].props('heading')).toBe(heading);
    expect(notices[0].text()).toContain('by hand');
  });

  it('explains a finished reading with no invoice data in plain Spanish', async () => {
    const mounted = await mountExpense(ExpenseNotices, {
      locale: 'es', props: { expense: expenseDetail({ reading_failure: 'unreadable' }) },
    });
    const notice = mounted.wrapper.getComponent(InlineFeedback);
    expect(notice.props('heading')).toBe('No hemos encontrado datos de una factura en este documento. Puedes rellenarlo a mano.');
    expect(notice.text()).not.toContain('Puedes rellenar el gasto a mano.');
  });

  it('offers Read again only when waiting may mend the failure', async () => {
    const mounted = await mountExpense(ExpenseNotices, { props: { expense: expenseDetail({ reading_failure: 'unavailable' }) } });
    const retry = mounted.wrapper.get('[data-testid="expense-read-again"]');
    expect([retry.text(), retry.attributes('aria-label'), retry.attributes('title')]).toEqual(['', 'Read again', 'Read again']);
    await retry.trigger('click');
    expect(mounted.wrapper.emitted('readAgain')).toHaveLength(1);
    await mounted.wrapper.setProps({ expense: expenseDetail({ reading_failure: 'unreadable' }) });
    expect(mounted.wrapper.find('[data-testid="expense-read-again"]').exists()).toBe(false);
  });

  it('links each possible duplicate without using its file name', async () => {
    const duplicate = { id: 'other', status: 'confirmed' as const, supplier_name: 'Iberdrola', number: 'F-1', issue_date: '2026-12-01', total: 12100 };
    const mounted = await mountExpense(ExpenseNotices, {
      props: { expense: expenseDetail({ possible_duplicate: true, duplicates: [duplicate] }) },
    });
    expect(mounted.wrapper.text()).toContain('Possible duplicate');
    const link = mounted.wrapper.get('[data-testid="expense-duplicate-other"]');
    expect(link.attributes('href')).toBe('/expense/expenses/other');
    expect(link.text()).toContain('F-1');
    expect(link.text()).not.toContain('december.pdf');
  });
});
