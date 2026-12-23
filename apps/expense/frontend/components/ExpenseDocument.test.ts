import { InlineFeedback } from '@erplora/ui/components';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../../../../base/frontend/lib/pdf', () => ({ renderPdf: vi.fn() }));
vi.mock('@erplora/ui/sdk', async (original) => ({
  ...await original<typeof import('@erplora/ui/sdk')>(),
  fetchFile: vi.fn().mockRejectedValue(new Error('offline')),
}));

import { expectHeard } from '../../../../base/frontend/__tests__/native-button';
import { expenseDetail } from '../__tests__/fixtures';
import { flush, mountExpense } from '../__tests__/mount-expense';
import ExpenseDocument from './ExpenseDocument.vue';

describe('ExpenseDocument', () => {
  it('shows an image from the expense file operation and offers download and zoom', async () => {
    const detail = expenseDetail({ document: { name: 'receipt.png', content_type: 'image/png', size: 100 } });
    const mounted = await mountExpense(ExpenseDocument, { props: { expense: detail } });
    const image = mounted.wrapper.get('[data-testid="expense-document-image"]');
    expect(image.attributes('src')).toContain('/api/expense/expenses/file?id=e1&inline=true');
    expect(image.attributes('alt')).toBe('receipt.png');
    const download = mounted.wrapper.get('[data-testid="expense-document-download"]');
    expect([download.text(), download.attributes('aria-label'), download.attributes('title')]).toEqual(['', 'Download document', 'Download document']);
    await download.trigger('click');
    expect(mounted.wrapper.emitted('download')).toHaveLength(1);
    await mounted.wrapper.get('[data-testid="expense-document-zoom-in"]').trigger('click');
    expect(image.attributes('style')).toContain('125%');
  });

  it('collapses the document on demand with an accessible disclosure', async () => {
    const mounted = await mountExpense(ExpenseDocument, { props: { expense: expenseDetail() } });
    const toggle = mounted.wrapper.get('[data-testid="expense-document-toggle"]');
    expect(toggle.attributes('aria-expanded')).toBe('true');
    await toggle.trigger('click');
    expect(toggle.attributes('aria-expanded')).toBe('false');
    expect(mounted.wrapper.find('[data-testid="expense-document-stage"]').exists()).toBe(false);
  });

  it('a screen reader hears its disclosure collapsed once the document is folded', async () => {
    const mounted = await mountExpense(ExpenseDocument, { props: { expense: expenseDetail() }, attachTo: document.body });
    const toggle = mounted.wrapper.get('[data-testid="expense-document-toggle"]');
    await expectHeard(() => toggle.element, 'aria-expanded', 'true');
    await toggle.trigger('click');
    await expectHeard(() => toggle.element, 'aria-expanded', 'false');
    mounted.wrapper.unmount();
  });

  it('shows a preview failure instead of a blank document', async () => {
    const mounted = await mountExpense(ExpenseDocument, {
      props: { expense: expenseDetail() },
      answers: { '/api/expense/expenses/file': [500, { error: { code: 'expense.boom', message: 'Could not read' } }] },
    });
    await flush();
    expect(mounted.wrapper.getComponent(InlineFeedback).props('heading')).toBe('The document could not be loaded');
  });
});
