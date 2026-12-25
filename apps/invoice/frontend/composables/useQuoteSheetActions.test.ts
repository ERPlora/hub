import { toastSuccess } from '@erplora/ui/shell';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick, shallowRef } from 'vue';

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
  const m = await mountComposable(() => {
    draft = useQuoteDraft();
    actions = useQuoteSheetActions(draft, shown);
  });
  await m.live();
  await m.result('base.business.get', business());
  await m.result('invoice.invoice.line_defaults', { tax_rate: '21.00' });
  draft.load(quote);
  return { ...m, draft, actions, shown };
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
  });

  it('changes a saved quote by its id, with its card', async () => {
    const s = await setup(DRAFT);
    s.draft.contact.value = 'Coral Verde';
    s.answerBy({ '/api/invoice/quotes/update': [200, { ...DRAFT, customer_contact: 'Coral Verde' }] });
    await s.actions.save();
    expect(s.sent()[0].body).toMatchObject({ quote_id: 'q1', customer_id: 'c1', customer_contact: 'Coral Verde' });
    expect(toastSuccess).toHaveBeenCalledWith('Quote PRE-2026-000001 saved');
    expect(mocks.replace).not.toHaveBeenCalled();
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

  it('more rows than fit: the reason is above the sheet and under the table (hub#4300)', async () => {
    const s = await setup(DRAFT);
    const lines = 'At most 100 rows fit, counting items, sections and notes, and there are 101.';
    s.answerBy({ '/api/invoice/quotes/update': [422, { error: { code: 'validation_error', message: 'Check the lines.', fields: { lines } } }] });
    await s.actions.save();
    expect(s.actions.failure.value).toEqual({ message: lines, retry: true });
    expect(s.actions.problems.value).toEqual({ lines });
  });

  it('a new quote whose answer was lost says so, and Retry goes as the same attempt until the server says it was used (hub#4292)', async () => {
    const s = await setup(null);
    const save = async (answer: [number, unknown]) => {
      s.answerBy({ '/api/invoice/quotes': answer });
      return s.actions.save();
    };
    const keys = () => s.sent().map((sent) => (sent.body as { attempt_key: string }).attempt_key);
    fill(s.draft);
    await save([502, 'Bad gateway']);
    expect(s.actions.heading.value).toBe('We couldn’t confirm whether the quote was saved');
    expect(s.actions.failure.value).toEqual({ message: 'Retry won’t save it twice.', retry: true });
    await save([422, { error: { code: 'validation_error', message: 'Check the lines.' } }]);
    expect(s.actions.heading.value).toBe('The quote could not be saved');
    await save([409, { error: { code: 'invoice.quote_attempt_key_reused', message: 'Already saved.' } }]);
    expect(await save([201, { ...DRAFT, id: 'q7' }])).not.toBeNull();
    const [lost, refused, reused, another] = keys();
    expect([refused, reused]).toEqual([lost, lost]);
    expect(lost).toMatch(/^quote-[\w-]{36}$/);
    expect(another).not.toBe(lost);
  });

  it('a change of a saved quote carries no attempt: sent again, it changes the same quote', async () => {
    const s = await setup(DRAFT);
    s.draft.contact.value = 'Coral Verde';
    s.answerBy({ '/api/invoice/quotes/update': [502, 'Bad gateway'] });
    await s.actions.save();
    expect(s.sent()[0].body).not.toHaveProperty('attempt_key');
    expect(s.actions.heading.value).toBe('The quote could not be saved');
  });
});

describe('useQuoteSheetActions: what a refusal leaves on the sheet while it is corrected (hub#3322)', () => {
  const CUSTOMER = 'Enter the customer’s name or choose their card.';
  const NO_ITEM = 'Add at least one item.';
  const FIX = 'Some parts of the quote are not complete yet.';

  it('the missing customer goes once its name is written, the missing item once the blank row is written, the notice with the first; Save says again what is still missing', async () => {
    const s = await setup(null);
    await s.actions.save();
    expect(s.actions.problems.value).toEqual({ customer_name: CUSTOMER, lines: NO_ITEM });
    expect(s.actions.failure.value).toEqual({ message: FIX, retry: false });

    s.draft.customerName.value = 'ZZA10-Prueba motivo';
    await nextTick();
    expect(s.actions.problems.value).toEqual({ lines: NO_ITEM });
    expect(s.actions.failure.value).toBeNull();

    const [blank] = s.draft.lines.lines.value;
    s.draft.lines.lines.value = [{ ...blank, description: 'Analysis', quantity: '2', price: '45.5', taxRate: '10' }];
    await nextTick();
    expect(s.actions.problems.value).toEqual({});

    s.draft.customerName.value = ' ';
    await s.actions.save();
    expect(s.sent()).toEqual([]);
    expect(s.actions.problems.value).toEqual({ customer_name: CUSTOMER });
    expect(s.actions.failure.value).toEqual({ message: FIX, retry: false });
  });

  it('a field the server refuses goes once what is written there changes, its notice once anything does; an untouched one stays', async () => {
    const s = await setup(DRAFT);
    s.draft.contact.value = 'Coral Verde';
    const fields = { customer_name: 'Too long.', 'lines.0.description': 'Too long too.' };
    s.answerBy({ '/api/invoice/quotes/update': [422, { error: { code: 'validation_error', message: 'Check the lines.', fields } }] });
    await s.actions.save();
    expect(s.actions.problems.value).toEqual({ customer_name: 'Too long.', 'row-1': 'Too long too.' });

    s.draft.customerName.value = 'Foster';
    await nextTick();
    expect(s.actions.problems.value).toEqual({ 'row-1': 'Too long too.' });
    expect(s.actions.failure.value).toBeNull();
  });

  it('a refusal of no field (marking it sent) is said, without offering to save again, until the sheet is written on', async () => {
    const s = await setup({ ...DRAFT, status: 'pending' });
    s.answerBy({ '/api/invoice/quotes/mark_sent': [409, { error: { code: 'invoice.quote_not_draft', message: 'This quote is no longer a draft.' } }] });
    await s.actions.markSent();
    expect(s.actions.failure.value).toEqual({ message: 'This quote is no longer a draft.', retry: false });
    s.draft.contact.value = 'Coral Verde';
    await nextTick();
    expect(s.actions.failure.value).toBeNull();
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

  it('marks nothing when the answer is no', async () => {
    const s = await setup(DRAFT);
    mocks.confirm.mockResolvedValue(false);
    await s.actions.answer('rejected');
    expect(s.sent()).toEqual([]);
  });
});
