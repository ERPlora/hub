// The open quote (INVOICE-F31, F29, F30): «Quote <number>» with its status (an expired one says so), its customer,
// date, validity, when it was answered, its notes, its lines and its totals, followed live. While it is
// pending, whoever makes quotes changes it («Edit quote») and marks it accepted or rejected, each asked first and said;
// a refusal is said right above the buttons. A quote that does not exist says so, with Back.
import { toastSuccess } from '@erplora/ui/shell';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { withMenu } from '../../../../base/frontend/__tests__/app-menu';
import { click, errorFrame, flush, type MountOptions, mountInvoice, OWNER } from '../__tests__/mount-invoice';
import InvoiceLinesTable from '../components/InvoiceLinesTable.vue';
import InvoiceTotals from '../components/InvoiceTotals.vue';
import QuoteFormModal from '../components/QuoteFormModal.vue';
import { plain } from '../lib/format';
import type { QuoteOut } from '../operations/quotes';
import QuoteDetailPage from './QuoteDetailPage.vue';

const mocks = vi.hoisted(() => ({ confirm: vi.fn() }));
vi.mock('@erplora/ui/components', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@erplora/ui/components')>()),
  useConfirm: () => ({ confirm: mocks.confirm }),
}));
beforeEach(() => {
  mocks.confirm.mockReset();
});

const OP = 'invoice.quote.get';
const MAKER = withMenu('invoice', { ...OWNER, permissions: [...OWNER.permissions, 'invoice.view_quote', 'invoice.add_quote'] });
const LOOKER = withMenu('invoice', { ...OWNER, permissions: ['invoice.view_invoice', 'invoice.view_quote'] });

const QUOTE: QuoteOut = {
  id: 'q1',
  number: 'PRE-2026-000001',
  status: 'pending',
  expired: false,
  date: '2026-11-20',
  valid_until: '2026-12-20',
  customer_id: null,
  customer_name: 'Reformas Lema SL',
  base_amount: 80000,
  tax_amount: 16800,
  total_amount: 96800,
  currency: 'EUR',
  currency_decimals: 2,
  notes: 'Materials not included',
  lines: [{ position: 1, description: 'Hours of work', quantity: '20.000', unit_price: '4000.00', tax_rate: '21.00', base_amount: 80000, tax_amount: 16800, total_amount: 96800 }],
  decided_at: null,
  decided_by: '',
  created_at: '2026-11-20T10:00:00Z',
  created_by: 'Ana',
};

async function setup(options: MountOptions = {}) {
  const m = await mountInvoice(QuoteDetailPage, { path: '/invoice/quotes/q1', props: { id: 'q1' }, session: MAKER, ...options });
  const call = await m.live();
  const show = (quote: QuoteOut, rev = 1) => m.result(OP, quote, {}, rev);
  const text = (testid: string) => plain(m.find(testid).text());
  return { ...m, call, show, text };
}

describe('QuoteDetailPage', () => {
  it('follows the quote by its id, with a spinner until it comes', async () => {
    const s = await setup();
    expect(s.params(OP)).toEqual([{ quote_id: 'q1' }]);
    expect(s.find('quote-detail-loading').exists()).toBe(true);
  });

  it('says its number, its status and its facts, its lines and its totals', async () => {
    const s = await setup();
    await s.show({ ...QUOTE, expired: true });
    expect(s.text('quote-detail-title')).toBe('Quote PRE-2026-000001');
    expect(s.text('quote-detail-status')).toBe('Expired');
    expect(['customer', 'date', 'valid-until', 'notes'].map((key) => s.text(`quote-detail-${key}`))).toEqual([
      'Reformas Lema SL',
      '11/20/2026',
      '12/20/2026',
      'Materials not included',
    ]);
    expect(s.find('quote-detail-created-by').exists()).toBe(false);
    expect(s.find('quote-detail-decided').exists()).toBe(false);
    expect(s.wrapper.findComponent(InvoiceLinesTable).props('lines')).toEqual(QUOTE.lines);
    // The rate is named by the tax of the business's territory, as in the window that made it.
    await s.result('tax.settings.get', { country_code: 'ES', region_code: 'ES-CN', regions: ['ES-CN'], tax_kind: 'igic', updated_at: null });
    expect(s.wrapper.findComponent(InvoiceLinesTable).props('taxes')).toEqual(['igic']);
    expect(s.wrapper.findComponent(InvoiceTotals).props('invoice')).toMatchObject({ total_amount: 96800 });
  });

  it('while pending, offers to change it, accept it and reject it; the edit button says its name only to the reader', async () => {
    const s = await setup();
    await s.show(QUOTE);
    const edit = s.find('quote-detail-edit');
    expect([edit.attributes('aria-label'), edit.attributes('title'), edit.text()]).toEqual(['Edit quote', 'Edit quote', '']);
    expect([s.text('quote-detail-accept'), s.text('quote-detail-reject')]).toEqual(['Mark as accepted', 'Mark as rejected']);
    await edit.trigger('click');
    expect(s.wrapper.findComponent(QuoteFormModal).props()).toMatchObject({ open: true, quote: QUOTE });
  });

  it('asks before accepting, then marks it by its id and says so', async () => {
    const s = await setup();
    await s.show(QUOTE);
    mocks.confirm.mockResolvedValue(true);
    s.answer(200, { ...QUOTE, status: 'accepted' });
    await click(s.find('quote-detail-accept').element);
    await flush();
    expect(mocks.confirm).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Mark PRE-2026-000001 as accepted?', message: 'An answered quote can no longer be changed.', confirmLabel: 'Mark as accepted' }),
    );
    expect(s.sent()).toEqual([{ method: 'POST', path: '/api/invoice/quotes/accept', query: {}, body: { quote_id: 'q1' } }]);
    expect(toastSuccess).toHaveBeenCalledWith('Quote PRE-2026-000001 marked as accepted');
  });

  it('cancelled, nothing is sent; a refusal to reject is said above the buttons', async () => {
    const s = await setup();
    await s.show(QUOTE);
    mocks.confirm.mockResolvedValue(false);
    await click(s.find('quote-detail-reject').element);
    await flush();
    expect(s.sent()).toEqual([]);
    mocks.confirm.mockResolvedValue(true);
    const refusal = 'This quote is no longer pending: only a pending quote is accepted or rejected. Nothing was changed.';
    s.answer(409, { error: { code: 'invoice.quote_not_pending', message: refusal } });
    await click(s.find('quote-detail-reject').element);
    await flush();
    expect(s.sent().at(-1)?.path).toBe('/api/invoice/quotes/reject');
    expect(s.text('quote-detail-error')).toBe(refusal);
  });

  it('answered, it says when, never the internal reference of who marked it, and offers nothing more', async () => {
    const s = await setup();
    await s.show({ ...QUOTE, status: 'rejected', decided_at: '2026-11-21T09:30:00Z', decided_by: 'saas:01a23585-3e4e' });
    expect(s.text('quote-detail-status')).toBe('Rejected');
    expect(s.wrapper.find('[data-testid="quote-detail-decided"]').element.closest('div')?.querySelector('dt')?.textContent).toBe('Rejected');
    expect(s.text('quote-detail-decided')).toBe('Nov 21, 2026, 10:30 AM');
    expect(s.text('quote-detail-decided')).not.toContain('saas:');
    expect(['edit', 'accept', 'reject'].map((id) => s.find(`quote-detail-${id}`).exists())).toEqual([false, false, false]);
  });

  it('whoever may only look gets no buttons', async () => {
    const s = await setup({ session: LOOKER });
    await s.show(QUOTE);
    expect(['edit', 'accept', 'reject'].map((id) => s.find(`quote-detail-${id}`).exists())).toEqual([false, false, false]);
    expect(s.wrapper.findComponent(QuoteFormModal).exists()).toBe(false);
  });

  it('a quote that does not exist says so, with Back', async () => {
    const s = await setup();
    s.call.push(errorFrame(s.subId(OP), 'invoice.quote_not_found'));
    await flush();
    expect(s.find('quote-detail-load-error').text()).toContain('Quote not found');
    expect(s.find('quote-detail-title').exists()).toBe(false);
  });

  it('says it in Spanish', async () => {
    const s = await setup({ locale: 'es' });
    await s.show(QUOTE);
    expect([s.text('quote-detail-title'), s.text('quote-detail-status'), s.text('quote-detail-accept')]).toEqual([
      'Presupuesto PRE-2026-000001',
      'Pendiente',
      'Marcar aceptado',
    ]);
  });
});
