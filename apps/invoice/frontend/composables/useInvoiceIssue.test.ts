import { ApiError } from '@erplora/ui/sdk';
import { toastSuccess } from '@erplora/ui/shell';
import { describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';

import { CREATED, ISSUE, RECIPIENT } from '../__tests__/invoice-create';
import { business, flush, mountComposable } from '../__tests__/mount-invoice';
import { useInvoiceDraft } from './useInvoiceDraft';
import { type IssueBy, useInvoiceIssue } from './useInvoiceIssue';

const ITEM = { uid: 1, kind: 'item' as const, description: 'Course', quantity: '1', price: '100', taxRate: '21' };
const CHECK = { code: 'invalid_payload', message: 'Check the highlighted details.' };

async function setup(by?: IssueBy) {
  let draft!: ReturnType<typeof useInvoiceDraft>;
  let issue!: ReturnType<typeof useInvoiceIssue>;
  const m = await mountComposable(
    () => {
      draft = useInvoiceDraft();
      issue = useInvoiceIssue(draft, by);
    },
    { path: '/invoice/invoices/new' },
  );
  await m.live();
  await m.result('base.business.get', business());
  await m.result('invoice.invoice.line_defaults', { tax_rate: '21.00' });
  draft.terms.seriesCode.value = 'FACT';
  draft.terms.invoiceType.value = 'F1';
  draft.terms.recipient.value = RECIPIENT;
  draft.lines.lines.value = [ITEM];
  const run = async () => {
    await issue.run();
    await flush();
  };
  const issued = () => m.sent().filter((sent) => sent.path === ISSUE);
  const keys = () => issued().map((sent) => (sent.body as { attempt_key: string }).attempt_key);
  return { ...m, draft, issue, run, issued, keys };
}

describe('useInvoiceIssue', () => {
  it('issues the invoice and opens it', async () => {
    const s = await setup();
    s.answerBy({ [ISSUE]: [201, CREATED] });
    await s.run();
    expect(s.issued()).toHaveLength(1);
    expect(s.issue.issued.value).toBe(true);
    expect(s.issue.failure.value).toBeNull();
    expect(s.router.currentRoute.value.fullPath).toBe('/invoice/invoices/i9');
  });

  it('says what is missing, where it is missing, and sends nothing', async () => {
    const s = await setup();
    s.draft.terms.recipient.value = { ...RECIPIENT, address: '' };
    await s.run();
    expect(s.issued()).toEqual([]);
    expect(s.issue.failure.value).toEqual({ message: 'Some parts of the invoice are not complete yet.', retry: false });
    expect(s.issue.problems.value).toEqual({ customer_address: 'An invoice needs the customer’s address.' });
  });

  it('a price that is no amount is said, and nothing is sent', async () => {
    const s = await setup();
    s.draft.lines.lines.value = [{ ...ITEM, price: 'ten' }];
    await s.run();
    expect(s.issued()).toEqual([]);
    expect(s.issue.failure.value?.message).toBe('Line 1, price: This is not an amount. Type a figure, for example 12.50.');
  });

  it('more rows than fit: the reason is above the sheet and under the table (hub#4300)', async () => {
    const s = await setup();
    const lines = 'At most 100 rows fit, counting items, sections and notes, and there are 101.';
    s.answerBy({ [ISSUE]: [422, { error: { ...CHECK, fields: { lines } } }] });
    await s.run();
    expect(s.issue.failure.value).toEqual({ message: lines, retry: false });
    expect(s.issue.problems.value).toEqual({ lines });
  });

  it('a refusal stays, each field under where it is written: a row under its row', async () => {
    const s = await setup();
    s.answerBy({ [ISSUE]: [422, { error: { ...CHECK, fields: { 'lines.0.tax_rate': 'Enter a number.', payment_iban: 'That IBAN is not valid.' } } }] });
    await s.run();
    expect(s.issue.failure.value).toEqual({ message: 'Check the highlighted details.', retry: false });
    expect(s.issue.problems.value).toEqual({ 'row-1': 'Enter a number.', payment_iban: 'That IBAN is not valid.' });
    expect(s.issue.issued.value).toBe(false);
  });

  it('a refused field goes once it changes and the notice once anything does; the next refusal says them again', async () => {
    const s = await setup();
    const refused = { error: { ...CHECK, fields: { customer_tax_id: 'That tax ID is not valid.', due_date: 'Before its date.' } } };
    s.answerBy({ [ISSUE]: [422, refused] });
    await s.run();
    s.draft.terms.recipient.value = { ...RECIPIENT, country: 'PT', idType: '02' };
    await nextTick();
    expect(s.issue.problems.value).toEqual({ due_date: 'Before its date.' });
    expect(s.issue.failure.value).toBeNull();
    await s.run();
    expect(s.issue.problems.value).toEqual({ customer_tax_id: 'That tax ID is not valid.', due_date: 'Before its date.' });
    expect(s.issue.failure.value?.message).toBe('Check the highlighted details.');
  });

  it('a sheet without items: the reason under the table goes once its blank row is written (hub#3322)', async () => {
    const s = await setup();
    s.draft.lines.lines.value = [{ ...ITEM, description: '', price: '' }];
    await s.run();
    expect(s.issue.problems.value).toEqual({ lines: 'Add at least one item.' });
    s.draft.lines.lines.value = [ITEM];
    await nextTick();
    expect(s.issue.problems.value).toEqual({});
    expect(s.issue.failure.value).toBeNull();
  });

  it('an answer that never came offers to try again, and says that trying again makes no other invoice', async () => {
    const s = await setup();
    s.answerBy({ [ISSUE]: () => Promise.reject(new TypeError('Failed to fetch')) });
    await s.run();
    expect(s.issue.failure.value).toEqual({ message: 'Retry won’t issue it twice.', retry: true });
  });

  it('the retry of a lost answer is the same attempt, and opens the invoice it had issued (hub#4292)', async () => {
    const s = await setup();
    s.answerBy({ [ISSUE]: [502, 'Bad gateway'] });
    await s.run();
    s.answerBy({ [ISSUE]: [201, CREATED] });
    await s.run();
    const [first, retry] = s.keys();
    expect(first).toMatch(/^invoice-[\w-]{36}$/);
    expect(retry).toBe(first);
    expect(s.router.currentRoute.value.fullPath).toBe('/invoice/invoices/i9');
  });

  it('a lost answer keeps its attempt through a refusal: only an attempt already used starts another', async () => {
    const s = await setup();
    s.answerBy({ [ISSUE]: [502, 'Bad gateway'] });
    await s.run();
    s.answerBy({ [ISSUE]: [422, { error: CHECK }] });
    await s.run();
    const used = 'Invoice FACT-2026-000004 was already issued.';
    s.answerBy({ [ISSUE]: [409, { error: { code: 'invoice.attempt_key_reused', message: used } }] });
    await s.run();
    expect(s.issue.failure.value).toEqual({ message: used, retry: false });
    s.answerBy({ [ISSUE]: [201, CREATED] });
    await s.run();
    const [lost, refused, reused, another] = s.keys();
    expect([refused, reused]).toEqual([lost, lost]);
    expect(another).not.toBe(lost);
  });

  it('a second press while it is issuing sends nothing more', async () => {
    const s = await setup();
    s.answerBy({ [ISSUE]: [201, CREATED] });
    const first = s.issue.run();
    await s.issue.run();
    await first;
    await flush();
    expect(s.issued()).toHaveLength(1);
  });

  it('issued another way (a quote’s conversion), it is that one, not a manual invoice, that runs; the invoice it made opens', async () => {
    const by = vi.fn(async () => ({ id: 'i7', number: 'FACT-2026-000007' }));
    const s = await setup(by);
    await s.run();
    expect([by.mock.calls.length, s.issued()]).toEqual([1, []]);
    expect(by.mock.calls[0]).toEqual([{ ...s.draft.payload(), attempt_key: expect.stringMatching(/^invoice-[\w-]{36}$/) }]);
    expect(toastSuccess).toHaveBeenCalledWith('Invoice FACT-2026-000007 issued');
    expect(s.router.currentRoute.value.fullPath).toBe('/invoice/invoices/i7');
  });

  it('issued another way, its refusal stays on the sheet like a manual invoice’s', async () => {
    const by = vi.fn(() => Promise.reject(new ApiError(409, 'invoice.quote_not_accepted', 'Only an accepted quote is turned into an invoice.')));
    const s = await setup(by);
    await s.run();
    expect(s.issue.failure.value).toEqual({ message: 'Only an accepted quote is turned into an invoice.', retry: false });
    expect(s.issue.issued.value).toBe(false);
  });

  it('a press once it is issued, before its page opens, issues no second invoice', async () => {
    const s = await setup();
    s.answerBy({ [ISSUE]: [201, CREATED] });
    await s.run();
    await s.run();
    expect(s.issued()).toHaveLength(1);
  });
});
