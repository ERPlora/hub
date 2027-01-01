import { InlineFeedback, StatusPill } from '@erplora/ui/components';
import { describe, expect, it, vi } from 'vitest';

import { expensePage, expenseRow } from '../__tests__/fixtures';
import { errorFrame, flush, mountExpense, subId } from '../__tests__/mount-expense';
import ReviewList from './ReviewList.vue';

const QUEUE = { status: 'to_review', limit: 5, offset: 0 };

async function setup(locale: 'en' | 'es' = 'en') {
  const mounted = await mountExpense(ReviewList, { locale });
  await mounted.live();
  return mounted;
}

describe('ReviewList', () => {
  it('reads the five newest documents waiting for review', async () => {
    const s = await setup();
    expect(s.params('expense.expense.list')).toEqual([QUEUE]);
    expect(s.wrapper.find('ion-skeleton-text').exists()).toBe(true);
  });

  it('names each by its supplier or its file, says when it arrived and marks the ones with no invoice data', async () => {
    const s = await setup('es');
    await s.result('expense.expense.list', expensePage({
      total: 4,
      rows: [
        expenseRow({ id: 'e1', supplier_name: 'Frutas García', total: 21240, created_at: '2026-12-03T10:00:00Z' }),
        expenseRow({ id: 'e2', supplier_name: '', file_name: 'ticket.jpg', total: 0, no_data: true }),
      ],
    }), { status: 'to_review' });
    const first = s.wrapper.get('[data-testid="expense-review-e1"]');
    expect(first.get('h3').text()).toBe('Frutas García');
    expect(first.get('p').text()).toMatch(/^Subido: 3 dic/);
    expect(first.get('.expense-report-rows__amount').text()).toBe('212,40 €');
    const second = s.wrapper.get('[data-testid="expense-review-e2"]');
    expect(second.get('h3').text()).toBe('ticket.jpg');
    expect(second.getComponent(StatusPill).props()).toMatchObject({ label: 'Sin datos de factura', tone: 'warning' });
    expect(second.find('.expense-report-rows__amount').exists()).toBe(false);
  });

  it('opens the review of a document', async () => {
    const s = await setup();
    await s.result('expense.expense.list', expensePage({ rows: [expenseRow({ id: 'e1' })] }), { status: 'to_review' });
    await s.wrapper.get('[data-testid="expense-review-e1"]').trigger('click');
    await flush();
    expect(s.router.currentRoute.value.path).toBe('/expense/expenses/e1');
  });

  it('says when nothing is left to review', async () => {
    const s = await setup('es');
    await s.result('expense.expense.list', expensePage({ rows: [], total: 0 }), { status: 'to_review' });
    expect(s.wrapper.text()).toBe('No queda nada por revisar');
  });

  it('says why it could not load and retries', async () => {
    const s = await setup();
    s.net.lastStream().push(errorFrame(subId(s.client, 'expense.expense.list', QUEUE), 'expense.boom'));
    await flush();
    expect(s.wrapper.getComponent(InlineFeedback).props('heading')).toBe('The expenses could not be loaded');
    const reconnect = vi.spyOn(s.client.stream, 'reconnect');
    await s.wrapper.get('[data-testid="expense-review-retry"]').trigger('click');
    expect(reconnect).toHaveBeenCalledOnce();
  });

  it('says it could not load, with Retry, not that nothing is left, when the server answers the live connection with an error first', async () => {
    const mounted = await mountExpense(ReviewList, { locale: 'en' });
    mounted.net.refuseLive(() => new Response('Service unavailable', { status: 503 }));
    await mounted.clock.advance(150);
    await flush();
    expect(mounted.wrapper.find('.expense-report-rows__empty').exists()).toBe(false);
    expect(mounted.wrapper.getComponent(InlineFeedback).props('heading')).toBe('The expenses could not be loaded');
    expect(mounted.wrapper.find('[data-testid="expense-review-retry"]').exists()).toBe(true);
  });
});
