import { InlineFeedback } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';

import { expenseDetail } from '../__tests__/fixtures';
import { mountExpense } from '../__tests__/mount-expense';
import type { ExpenseOut } from '../../../../frontend/generated/operation-types/expense';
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

  const NOTHING_READ: Partial<ExpenseOut> = {
    status: 'to_review', reading_failure: '', supplier_name: '', supplier_tax_id: '', number: '', issue_date: null,
    total: 0, category: '', vat_breakdown: [],
  };

  it('says plainly when the server found no invoice data in the read document', async () => {
    const mounted = await mountExpense(ExpenseNotices, {
      locale: 'es', props: { expense: expenseDetail({ ...NOTHING_READ, no_data: true }) },
    });
    const notice = mounted.wrapper.get('[data-testid="expense-nothing-found"]');
    expect(notice.text()).toContain('No hemos encontrado datos de una factura en este documento.');
    expect(notice.text()).toContain('Puedes rellenarlo a mano.');
  });

  it('says the document is in another currency and asks for its amounts in the business currency', async () => {
    const mounted = await mountExpense(ExpenseNotices, { locale: 'es', props: { expense: expenseDetail({ document_currency: 'USD' }) } });
    await mounted.live();
    const notice = mounted.wrapper.get('[data-testid="expense-document-currency"]');
    expect(notice.text()).toContain('Este documento está en USD');
    expect(notice.text()).toContain('Escribe sus importes en EUR: los que te cobró el banco.');
  });

  it('says nothing about the currency of a document in the business currency', async () => {
    const mounted = await mountExpense(ExpenseNotices, { props: { expense: expenseDetail() } });
    expect(mounted.wrapper.find('[data-testid="expense-document-currency"]').exists()).toBe(false);
  });

  it('leaves that decision to the server: empty fields alone say nothing', async () => {
    const mounted = await mountExpense(ExpenseNotices, { props: { expense: expenseDetail({ ...NOTHING_READ, no_data: false }) } });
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

  it.each(['quota', 'unavailable', 'unreadable'] as const)(
    'says nothing of a %s reading once the expense is confirmed: it was already filled in',
    async (failure) => {
      const mounted = await mountExpense(ExpenseNotices, {
        props: { expense: expenseDetail({ status: 'confirmed', reading_failure: failure }) },
      });
      expect(mounted.wrapper.findAllComponents(InlineFeedback)).toHaveLength(0);
      expect(mounted.wrapper.find('[data-testid="expense-read-again"]').exists()).toBe(false);
      expect(mounted.wrapper.find('[data-testid="expense-view-plans"]').exists()).toBe(false);
    },
  );

  it.each(['quota', 'unavailable', 'unreadable'] as const)(
    'to whoever only looks, says why it was not read (%s) and offers neither reading it again nor filling it in',
    async (failure) => {
      const mounted = await mountExpense(ExpenseNotices, { props: { readonly: true, expense: expenseDetail({ reading_failure: failure }) } });
      expect(mounted.wrapper.findAllComponents(InlineFeedback)).toHaveLength(1);
      expect(mounted.wrapper.text()).not.toContain('by hand');
      expect(mounted.wrapper.findAll('ion-button')).toHaveLength(0);
    },
  );

  it('asks nothing else of whoever only looks: not to fill it in, nor its amounts, nor to decide on a duplicate', async () => {
    const duplicate = { id: 'other', status: 'confirmed' as const, supplier_name: 'Iberdrola', number: 'F-1', issue_date: '2026-12-01', total: 12100 };
    const mounted = await mountExpense(ExpenseNotices, {
      props: { readonly: true, expense: expenseDetail({ ...NOTHING_READ, no_data: true, document_currency: 'USD', possible_duplicate: true, duplicates: [duplicate] }) },
    });
    await mounted.live();
    expect(mounted.wrapper.findAllComponents(InlineFeedback).map((notice) => notice.props('heading'))).toEqual([
      'We could not find invoice data in this document.', 'This document is in USD', 'Possible duplicate',
    ]);
    expect(mounted.wrapper.text()).not.toMatch(/by hand|Write its amounts|You can discard/);
    expect(mounted.wrapper.get('[data-testid="expense-duplicate-other"]').find('.ep-text-whole').text()).toBe('F-1');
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
