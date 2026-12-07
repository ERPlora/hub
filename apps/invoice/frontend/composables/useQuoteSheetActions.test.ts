import { toastSuccess } from '@erplora/ui/shell';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { shallowRef } from 'vue';

import { business, flush, mountComposable } from '../__tests__/mount-invoice';
import { QUOTE } from '../__tests__/quote';
import type { QuoteOut } from '../operations/quotes';
import { type QuoteDraft, useQuoteDraft } from './useQuoteDraft';
import { useQuoteSheetActions } from './useQuoteSheetActions';

const mocks = vi.hoisted(() => ({ confirm: vi.fn(), replace: vi.fn() }));
vi.mock('@erplora/ui/components', async (importOriginal) =>
  (await import('../../../../base/frontend/__tests__/confirm')).componentsConfirmingWith(importOriginal, mocks.confirm),
);
vi.mock('vue-router', async (importOriginal) => ({ ...(await importOriginal<object>()), useRouter: () => ({ replace: mocks.replace }) }));
beforeEach(() => {
  mocks.confirm.mockReset();
  mocks.replace.mockReset();
});
afterEach(() => vi.restoreAllMocks());

const DRAFT: QuoteOut = { ...QUOTE, status: 'draft' };

async function setup(quote: QuoteOut | null) {
  let draft!: QuoteDraft;
  let actions!: ReturnType<typeof useQuoteSheetActions>;
  const shown = shallowRef<QuoteOut | null>(quote);
  const created = vi.fn<(id: string) => void>();
  const m = await mountComposable(() => {
    draft = useQuoteDraft();
    actions = useQuoteSheetActions(draft, shown, created);
  });
  await m.live();
  await m.result('base.business.get', business());
  await m.result('invoice.invoice.line_defaults', { tax_rate: '21.00' });
  draft.load(quote);
  return { ...m, draft, actions, shown, created };
}

const fill = (draft: QuoteDraft) => {
  draft.customerName.value = 'Foster Food';
  draft.lines.lines.value = [{ uid: 1, kind: 'item', description: 'Analysis', quantity: '4', price: '45', taxRate: '21' }];
};

describe('useQuoteSheetActions: Save', () => {
  it('sends nothing while something is missing, and says what under each row and above the sheet', async () => {
    const s = await setup(null);
    expect(await s.actions.save()).toBeNull();
    expect(s.sent()).toEqual([]);
    expect(s.actions.problems.value.customer_name).toBe('Enter the customer’s name or choose their card.');
    expect(s.actions.failure.value).toEqual({ message: 'Some parts of the quote are not complete yet.', retry: false });
  });

  it('makes a new quote, says so, keeps it as the sheet now holds it and goes to its own page', async () => {
    const s = await setup(null);
    fill(s.draft);
    s.answerBy({ '/api/invoice/quotes': [201, { ...DRAFT, id: 'q7', number: 'PRE-2026-000007' }] });
    const saved = await s.actions.save();
    expect(saved?.id).toBe('q7');
    expect(s.sent()[0].body).toMatchObject({ customer_name: 'Foster Food', lines: [{ description: 'Analysis', unit_price: 4500 }] });
    expect(toastSuccess).toHaveBeenCalledWith('Quote PRE-2026-000007 created');
    expect(s.draft.dirty.value).toBe(false);
    expect(mocks.replace).toHaveBeenCalledWith('/invoice/quotes/q7');
    expect(s.created).toHaveBeenCalledWith('q7');
    expect(s.created.mock.invocationCallOrder[0]).toBeLessThan(mocks.replace.mock.invocationCallOrder[0]);
  });

  it('changes a saved quote by its id, with its card', async () => {
    const s = await setup(DRAFT);
    s.draft.contact.value = 'Coral Verde';
    s.answerBy({ '/api/invoice/quotes/update': [200, { ...DRAFT, customer_contact: 'Coral Verde' }] });
    await s.actions.save();
    expect(s.sent()[0].body).toMatchObject({ quote_id: 'q1', customer_id: 'c1', customer_contact: 'Coral Verde' });
    expect(toastSuccess).toHaveBeenCalledWith('Quote PRE-2026-000001 saved');
    expect([mocks.replace.mock.calls, s.created.mock.calls]).toEqual([[], []]);
  });

  it('keeps what was written when it cannot save, says why with Retry and puts each refused field under its row', async () => {
    const s = await setup(DRAFT);
    s.draft.contact.value = 'Coral Verde';
    s.answerBy({ '/api/invoice/quotes/update': [422, { error: { code: 'validation_error', message: 'Check the lines.', fields: { 'lines.0.description': 'Too long.' } } }] });
    expect(await s.actions.save()).toBeNull();
    expect(s.actions.failure.value).toEqual({ message: 'Check the lines.', retry: true });
    expect(s.actions.problems.value).toEqual({ 'row-1': 'Too long.' });
    expect(s.draft.contact.value).toBe('Coral Verde');
    expect(s.draft.dirty.value).toBe(true);
  });
});

describe('useQuoteSheetActions: the quote’s status', () => {
  it('marks a draft as sent and says so', async () => {
    const s = await setup(DRAFT);
    s.answerBy({ '/api/invoice/quotes/mark_sent': [200, { ...DRAFT, status: 'pending' }] });
    await s.actions.markSent();
    expect(s.sent().map((call) => [call.path, call.body])).toEqual([['/api/invoice/quotes/mark_sent', { quote_id: 'q1' }]]);
    expect(toastSuccess).toHaveBeenCalledWith('Quote PRE-2026-000001 marked as sent');
  });

  it('asks before marking it accepted, saves what was written first, then marks it', async () => {
    const s = await setup(DRAFT);
    s.draft.contact.value = 'Coral Verde';
    mocks.confirm.mockResolvedValue(true);
    s.answerBy({ '/api/invoice/quotes/update': [200, DRAFT], '/api/invoice/quotes/accept': [200, { ...DRAFT, status: 'accepted' }] });
    await s.actions.answer('accepted');
    await flush();
    expect(mocks.confirm).toHaveBeenCalledWith(expect.objectContaining({ title: 'Mark PRE-2026-000001 as accepted?' }));
    expect(s.sent().map((call) => call.path)).toEqual(['/api/invoice/quotes/update', '/api/invoice/quotes/accept']);
  });

  it('says why the server refused to mark it, without offering to save again', async () => {
    const s = await setup({ ...DRAFT, status: 'pending' });
    s.answerBy({ '/api/invoice/quotes/mark_sent': [409, { error: { code: 'invoice.quote_not_draft', message: 'This quote is no longer a draft.' } }] });
    await s.actions.markSent();
    expect(s.actions.failure.value).toEqual({ message: 'This quote is no longer a draft.', retry: false });
  });

  it('marks nothing when the answer is no', async () => {
    const s = await setup(DRAFT);
    mocks.confirm.mockResolvedValue(false);
    await s.actions.answer('rejected');
    expect(s.sent()).toEqual([]);
  });
});
