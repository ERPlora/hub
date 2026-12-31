import { describe, expect, it } from 'vitest';

import { flush, mountExpense } from '../__tests__/mount-expense';
import ExpenseDetailPage from './ExpenseDetailPage.vue';

const ID = 'not-an-expense';

/** The `error` frame the Hub sends for the expense's subscription, with the reasons per field it carries. */
function refusal(subId: string, code: string, message: string, fields?: Record<string, string>): string {
  return `event: error\ndata: ${JSON.stringify({ id: subId, error: { code, message, ...(fields ? { fields } : {}) } })}\n\n`;
}

async function openedRefused(code: string, message: string, fields?: Record<string, string>) {
  const s = await mountExpense(ExpenseDetailPage, { path: `/expense/expenses/${ID}`, props: { id: ID }, stubs: { ExpenseDocument: true } });
  await s.live();
  s.net.lastStream().push(refusal(s.subId('expense.expense.get', { id: ID }), code, message, fields));
  await flush();
  return s;
}

const offersRetry = (s: Awaited<ReturnType<typeof openedRefused>>): boolean =>
  s.wrapper.findAll('ion-button').some((button) => button.text() === 'Retry');

describe('ExpenseDetailPage opened by a link to no expense', () => {
  // A link copied wrong carries an id that is not one; the Hub refuses it as data that does not hold, not as missing.
  it.each([
    ['a link copied wrong', 'invalid_payload', 'Invalid parameters.', { id: 'Enter a valid UUID.' }],
    ['a link to an expense that no longer exists', 'not_found', 'This expense no longer exists.', undefined],
  ])('opened by %s, says the expense no longer exists, with no retry that could bring it back', async (_, code, message, fields) => {
    const s = await openedRefused(code, message, fields);

    expect(s.wrapper.text()).toContain('This expense no longer exists.');
    expect(s.wrapper.text()).not.toContain('Invalid parameters.');
    expect(offersRetry(s)).toBe(false);
  });

  it('a failure that may pass says why and still offers to retry', async () => {
    const s = await openedRefused('internal_error', 'Internal error');

    expect(s.wrapper.text()).toContain('Internal error');
    expect(offersRetry(s)).toBe(true);
  });
});
