import { describe, expect, it, vi } from 'vitest';

import { withMenu } from '../../../../base/frontend/__tests__/app-menu';
import { business, flush, mountComposable, OWNER } from '../__tests__/mount-invoice';
import { ComposableHost } from '../__tests__/composable-host';
import { comeBack, leave, leaveAndReturn } from '../__tests__/page-return';
import { PAGE_CALL } from '../__tests__/page-tools';
import { QUOTE } from '../__tests__/quote';
import { NO_TEMPLATES, RENOVATIONS, TEMPLATE_READ, templateList, WEDDINGS } from '../__tests__/template';
import { leaveSavedQuote } from '../lib/savedQuote';
import type { QuoteOut } from '../../../../frontend/generated/operation-types/invoice';
import { useQuoteDraft } from './useQuoteDraft';
import { useQuoteSheet } from './useQuoteSheet';
import type { Written } from './useWritten';

const MAKER = withMenu('invoice', { ...OWNER, permissions: [...OWNER.permissions, 'invoice.view_quote', 'invoice.add_quote'] });
const LOOKER = withMenu('invoice', { ...OWNER, permissions: ['invoice.view_invoice', 'invoice.view_quote'] });
const CARD = { id: 'c1', name: 'Lema', company_name: 'Reformas Lema SL', tax_id: 'B11111111', address: 'Rúa Nova 1', postal_code: '15001', city: 'A Coruña', country: 'ES' };

async function setup(id: string | undefined, session = MAKER) {
  let sheet!: ReturnType<typeof useQuoteSheet>;
  const m = await mountComposable(
    () => {
      sheet = useQuoteSheet(() => id);
    },
    { session },
  );
  m.answerBy({ '/api/customer/customers/detail': [200, CARD] });
  await m.live();
  await m.result('base.business.get', business());
  await m.result('invoice.quote.line_defaults', { tax_rate: '21.00' });
  return { ...m, sheet: () => sheet };
}

/** A new sheet, open with the template for new documents. */
async function openNew() {
  const s = await setup(undefined);
  s.answerBy({ [TEMPLATE_READ]: [200, RENOVATIONS] });
  await s.result('invoice.template.list', templateList());
  await flush();
  return s;
}

describe('useQuoteSheet', () => {
  it('a new sheet is written from scratch, with nothing to read', async () => {
    const s = await setup(undefined);
    expect(s.params('invoice.quote.get')).toEqual([]);
    expect(s.sheet().ready.value).toBe(false);
    await s.result('invoice.template.list', NO_TEMPLATES);
    expect(s.sheet().ready.value).toBe(true);
    expect(s.sheet().editable.value).toBe(true);
    expect(s.sheet().draft.lines.lines.value).toHaveLength(1);
  });

  it('left open past midnight, a new sheet moves on to the new day and a saved quote keeps its own', async () => {
    vi.useFakeTimers({ now: new Date('2026-12-31T22:58:30Z'), toFake: ['Date', 'setInterval', 'clearInterval'] });
    try {
      const fresh = await setup(undefined);
      const saved = await setup('q1');
      await saved.result('invoice.quote.get', { ...QUOTE, status: 'draft' });
      expect([fresh.sheet().today.value, saved.sheet().draft.date.value]).toEqual(['2026-12-31', QUOTE.date]);
      vi.advanceTimersByTime(120_000);
      expect(fresh.sheet().today.value).toBe('2027-01-01');
      expect(fresh.sheet().draft.date.value).toBe('');
      expect(saved.sheet().draft.date.value).toBe(QUOTE.date);
    } finally {
      vi.useRealTimers();
    }
  });

  it('opens a saved quote as it is, with its card’s tax details, and changes it while a draft or pending', async () => {
    const s = await setup('q1');
    expect(s.params('invoice.quote.get')).toEqual([{ quote_id: 'q1' }]);
    expect(s.sheet().ready.value).toBe(false);
    await s.result('invoice.quote.get', { ...QUOTE, status: 'draft' } satisfies QuoteOut);
    expect(s.sheet().ready.value).toBe(true);
    expect(s.sheet().draft.customerName.value).toBe('Reformas Lema SL');
    expect(s.sheet().editable.value).toBe(true);
    await new Promise((done) => setTimeout(done, 0));
    expect(s.sheet().draft.card.value?.customer_tax_id).toBe('B11111111');
    expect(s.sheet().draft.dirty.value).toBe(false);
  });

  it.each([
    ['accepted', MAKER],
    ['invoiced', MAKER],
    ['pending', LOOKER],
  ] as const)('a quote %s cannot be changed by this person', async (status, session) => {
    const s = await setup('q1', session);
    await s.result('invoice.quote.get', { ...QUOTE, status });
    expect(s.sheet().editable.value).toBe(false);
  });

  it('keeps what was typed when the quote changes on the server', async () => {
    const s = await setup('q1');
    await s.result('invoice.quote.get', { ...QUOTE, status: 'draft' });
    s.sheet().draft.contact.value = 'Coral Verde';
    await s.result('invoice.quote.get', { ...QUOTE, status: 'draft', notes: 'Other' }, {}, 2);
    expect(s.sheet().draft.contact.value).toBe('Coral Verde');
  });

  it('a quote just made opens at once with what was written while it was saved, and the server’s copy leaves it', async () => {
    const made = { ...QUOTE, id: 'q7', status: 'draft' } satisfies QuoteOut;
    let written!: Written;
    await mountComposable(() => {
      const draft = useQuoteDraft();
      draft.load(made);
      const sent = draft.written();
      draft.contact.value = 'Coral Verde';
      written = draft.writtenSince(sent);
    });
    leaveSavedQuote({ quote: made, written: () => written });
    const s = await setup('q7');
    expect(s.sheet().ready.value).toBe(true);
    expect(s.sheet().draft.contact.value).toBe('Coral Verde');
    expect(s.sheet().draft.customerName.value).toBe(QUOTE.customer_name);
    await s.result('invoice.quote.get', made);
    expect(s.sheet().draft.contact.value).toBe('Coral Verde');
    expect(s.sheet().draft.dirty.value).toBe(true);
  });

  it('the tax details of the customer’s card stay on the sheet when something is written while it is saved', async () => {
    const s = await setup('q1');
    await s.result('invoice.quote.get', { ...QUOTE, status: 'draft' });
    await new Promise((done) => setTimeout(done, 0));
    s.sheet().draft.contact.value = 'Coral Verde';
    const saved = { ...QUOTE, status: 'draft', customer_contact: 'Coral Verde' } satisfies QuoteOut;
    s.answerBy({ '/api/invoice/quotes/update': [200, saved] });
    const pressed = s.sheet().actions.save();
    s.sheet().draft.notes.value = 'Written meanwhile';
    await pressed;
    await s.result('invoice.quote.get', saved, {}, 2);
    expect(s.sheet().draft.card.value).toMatchObject({ customer_id: 'c1', customer_tax_id: 'B11111111', customer_address: expect.stringContaining('Rúa Nova 1') });
    expect(s.sheet().draft.notes.value).toBe('Written meanwhile');
  });

  it('a new sheet starts with the texts, the logo and the colour of the template for new documents', async () => {
    const s = await openNew();
    expect(s.sheet().ready.value).toBe(true);
    expect(s.sheet().draft.notes.value).toBe('Thank you');
    expect(s.sheet().templates.look.value.color).toBe('#aa3300');
  });

  it('a saved quote shows its own template, and a new one without any the business’s logo', async () => {
    const s = await setup('q1');
    await s.result('invoice.template.list', templateList());
    await s.result('invoice.quote.get', { ...QUOTE, status: 'draft', template: { id: 't2', name: 'Weddings' } });
    expect(s.sheet().templates.current.value?.id).toBe('t2');
    expect(s.sheet().draft.notes.value).toBe(QUOTE.notes);
    const blank = await setup(undefined);
    await blank.result('base.business.get', business({ logo_url: WEDDINGS.logo_url }), {}, 2);
    await blank.result('invoice.template.list', NO_TEMPLATES);
    expect(blank.sheet().templates.look.value).toEqual({ color: '', logo: WEDDINGS.logo_url });
  });

  it('left and opened again, a new sheet is a new one: from the template for new documents, not from the one saved on it', async () => {
    const s = await openNew();
    const { draft, templates, proposals } = s.sheet();
    draft.customerName.value = 'Bodas Mar';
    draft.lines.lines.value = [{ uid: 1, kind: 'item', description: 'Cake', quantity: '1', price: '40', taxRate: '21' }];
    templates.adopt(WEDDINGS);
    await proposals.tool.run({ blocks: [{ kind: 'text', title: 'Access', body: 'By the yard' }] }, new AbortController().signal, PAGE_CALL);
    expect([templates.current.value?.id, proposals.count.value]).toEqual(['t2', 1]);

    leaveAndReturn(s.wrapper.findComponent(ComposableHost));
    await flush();
    expect(s.sheet().ready.value).toBe(true);
    expect([templates.current.value?.id, draft.notes.value, draft.customerName.value]).toEqual(['t1', 'Thank you', '']);
    expect(draft.lines.lines.value.map((line) => line.description)).toEqual(['']);
    expect([draft.dirty.value, proposals.count.value]).toEqual([false, 0]);
  });

  it('left and opened again, a saved quote is as it was saved', async () => {
    const s = await setup('q1');
    await s.result('invoice.quote.get', { ...QUOTE, status: 'draft' });
    await flush();
    s.sheet().draft.customerName.value = 'Typed and discarded';
    leaveAndReturn(s.wrapper.findComponent(ComposableHost));
    await flush();
    expect(s.sheet().draft.customerName.value).toBe(QUOTE.customer_name);
    expect(s.sheet().draft.card.value).toMatchObject({ customer_id: 'c1', customer_tax_id: 'B11111111' });
    expect(s.sheet().draft.dirty.value).toBe(false);
  });

  it('left while the template for new documents changes, a new sheet waits to know it and starts from it', async () => {
    const s = await openNew();
    const page = s.wrapper.findComponent(ComposableHost);
    leave(page);
    await s.clock.advance(5000);
    comeBack(page);
    await s.live();
    expect(s.sheet().ready.value).toBe(false);
    s.answerBy({ [TEMPLATE_READ]: [200, WEDDINGS] });
    await s.result('invoice.template.list', templateList({ ...RENOVATIONS, is_default: false }, { ...WEDDINGS, is_default: true }), {}, 2);
    await flush();
    expect([s.sheet().ready.value, s.sheet().templates.current.value?.id]).toEqual([true, 't2']);
  });

  it('left with a save whose answer never came, what is saved after opening it again is another quote', async () => {
    const s = await setup(undefined);
    await s.result('invoice.template.list', NO_TEMPLATES);
    const save = async () => {
      s.sheet().draft.customerName.value = 'Bodas Mar';
      s.sheet().draft.lines.lines.value = [{ uid: 1, kind: 'item', description: 'Cake', quantity: '1', price: '40', taxRate: '21' }];
      s.answerBy({ '/api/invoice/quotes': [502, {}] });
      await s.sheet().actions.save();
    };
    await save();
    expect(s.sheet().actions.failure.value).not.toBeNull();
    leaveAndReturn(s.wrapper.findComponent(ComposableHost));
    await flush();
    expect(s.sheet().actions.failure.value).toBeNull();
    await save();
    const [before, after] = s.sent().filter((sent) => sent.path === '/api/invoice/quotes').map((sent) => (sent.body as { attempt_key: string }).attempt_key);
    expect(after).not.toBe(before);
  });

  it('tells the assistant the document open is a quote, when it proposes and beside each message (hub#5063)', async () => {
    const { proposals } = (await openNew()).sheet();
    const said = await proposals.tool.run({ rows: [{ description: 'Paint', price: 45 }] }, new AbortController().signal, PAGE_CALL);
    expect(said).toMatchObject({ document: 'quote', note: expect.stringContaining('the quote is kept only when the person saves it on the sheet') });
    expect(proposals.tool.now?.()).toMatchObject({ document: 'quote' });
  });
});
