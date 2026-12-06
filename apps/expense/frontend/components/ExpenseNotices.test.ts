import { InlineFeedback } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';

import { expenseDetail } from '../__tests__/fixtures';
import { mountExpense } from '../__tests__/mount-expense';
import type { ExpenseDetail } from '../operations/expense';
import ExpenseNotices from './ExpenseNotices.vue';

describe('ExpenseNotices', () => {
  it.each([
    ['quota', 'No AI readings left this month'],
    ['unsupported', 'This document type cannot be read'],
    ['too_large', 'The document is too large to read'],
    ['unreadable', 'The document could not be read'],
    ['unavailable', 'The assistant did not answer'],
  ] as const)('explains %s with a way forward', async (failure, heading) => {
    const mounted = await mountExpense(ExpenseNotices, { props: { expense: expenseDetail({ reading_failure: failure }) } });
    const notices = mounted.wrapper.findAllComponents(InlineFeedback);
    expect(notices[0].props('heading')).toBe(heading);
    expect(notices[0].text()).toContain('by hand');
  });

  const NOTHING_READ = {
    status: 'to_review', reading_failure: '', supplier_name: '', supplier_tax_id: '', number: '', issue_date: null,
    total: 0, category: '',
  } as const;

  it('says plainly when a finished reading found no invoice data', async () => {
    const mounted = await mountExpense(ExpenseNotices, {
      locale: 'es', props: { expense: expenseDetail({ ...NOTHING_READ, vat_breakdown: [] }) },
    });
    const notice = mounted.wrapper.get('[data-testid="expense-nothing-found"]');
    expect(notice.text()).toContain('No hemos encontrado datos de una factura en este documento.');
    expect(notice.text()).toContain('Puedes rellenarlo a mano.');
  });

  it.each([
    ['still being read', { status: 'reading' }],
    ['a failed reading', { reading_failure: 'unreadable' }],
    ['a supplier was read', { supplier_name: 'Iberdrola' }],
    ['a total was read', { total: 1210 }],
    ['a VAT line was read', { vat_breakdown: [{ base: 1000, rate: '21.00', tax: 210 }] }],
  ] as [string, Partial<ExpenseDetail>][])('keeps that notice away when %s', async (_case, fields) => {
    const mounted = await mountExpense(ExpenseNotices, {
      props: { expense: expenseDetail({ ...NOTHING_READ, vat_breakdown: [], ...fields }) },
    });
    expect(mounted.wrapper.find('[data-testid="expense-nothing-found"]').exists()).toBe(false);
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
