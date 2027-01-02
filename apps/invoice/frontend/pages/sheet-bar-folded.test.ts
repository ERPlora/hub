// The sheets of a quote and of a manual invoice when the bar folds their actions into its «⋮» on a page wider than a
// phone's (INVOICE-F36, F38, F39): a tablet held upright leaves the title no room beside them. Their button goes to the
// foot with the total, as on a phone, and «⋮» lists each action with its words, without a second «⋮» in it.
import { type Component } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { withMenu } from '../../../../base/frontend/__tests__/app-menu';
import { stubResizeObserver } from '../../../../base/frontend/__tests__/resize-observer';
import { CustomerSearchStub, SeriesSelectStub } from '../__tests__/invoice-create';
import { business, click, flush, mountInvoice, OWNER } from '../__tests__/mount-invoice';
import { QUOTE } from '../__tests__/quote';
import { overlayStub } from '../__tests__/sheet';
import { RENOVATIONS, TEMPLATE_READ, templateList } from '../__tests__/template';
import { plain } from '../lib/format';
import { INVOICE_SHEET, QUOTE_SHEET } from '../lib/sheetReads';
import type { QuoteOut } from '../../../../frontend/generated/operation-types/invoice';
import InvoiceSheetPage from './InvoiceSheetPage.vue';
import QuoteSheetPage from './QuoteSheetPage.vue';

const KEEPER = withMenu('invoice', { ...OWNER, permissions: [...OWNER.permissions, 'invoice.view_quote', 'invoice.add_quote', 'invoice.manage_series'] });
const DRAFT: QuoteOut = { ...QUOTE, status: 'draft', customer_id: null };
const TABLET = 820;

/** Whether the bar has no room for its title beside the actions: happy-dom lays nothing out. */
let crowded = true;

beforeEach(() => {
  crowded = true;
  stubResizeObserver(TABLET);
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(TABLET);
  vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(TABLET);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(41);
  vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockImplementation(function (this: HTMLElement) {
    return this.classList.contains('topbar-title') && crowded ? 61 : 41;
  });
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

async function setup(page: Component, path: string, quote?: QuoteOut) {
  const m = await mountInvoice(page, {
    path,
    props: quote ? { id: quote.id } : {},
    session: KEEPER,
    stubs: { SeriesSelect: SeriesSelectStub, CustomerSearch: CustomerSearchStub, IonPopover: overlayStub('IonPopover'), IonModal: overlayStub('IonModal') },
    answers: { [TEMPLATE_READ]: [200, RENOVATIONS] },
  });
  await m.live();
  await m.result('base.business.get', business());
  await m.result((page === QuoteSheetPage ? QUOTE_SHEET : INVOICE_SHEET).lineDefaults, { tax_rate: '21.00' });
  await m.result('invoice.template.list', templateList());
  await flush();
  if (quote) await m.result('invoice.quote.get', quote);
  await flush();
  /** Where the sheet's button is: once, in the bar or at the foot. */
  const placed = (testid: string) =>
    m.wrapper.findAll(`[data-testid="${testid}"]`).map((button) => (button.element.closest('.invoice-sheet-foot') ? 'foot' : 'bar'));
  async function rows(): Promise<{ id: string | undefined; words: string }[]> {
    await click(m.find('topbar-more').element);
    return m.wrapper.findAll('[data-testid="topbar-more-menu"] ion-button').map((row) => ({ id: row.attributes('data-testid'), words: plain(row.text()) }));
  }
  return { ...m, placed, rows };
}
const openQuote = (quote: QuoteOut = DRAFT) => setup(QuoteSheetPage, `/invoice/quotes/${quote.id}`, quote);

describe('the sheet of a quote whose bar folds its actions on a tablet', () => {
  it('a draft has the total and «Save» at the foot, not in «⋮»', async () => {
    const s = await openQuote();
    expect(s.placed('quote-sheet-save')).toEqual(['foot']);
    expect(s.find('quote-sheet-foot-total').exists()).toBe(true);
    expect((await s.rows()).map((row) => row.id)).not.toContain('quote-sheet-save');
  });

  it('«⋮» lists every action with its words, the template and «Save as template» among them, with no second «⋮»', async () => {
    const s = await openQuote();
    const rows = await s.rows();
    expect(rows.filter((row) => !row.words)).toEqual([]);
    expect(rows.map((row) => row.id)).toEqual(expect.arrayContaining(['sheet-template', 'sheet-template-keep']));
    expect(s.find('sheet-more').exists()).toBe(false);
  });

  it('the templates picked from «⋮» come up from the bottom: nothing is left on the bar to open beside', async () => {
    const s = await openQuote();
    await s.rows();
    await click(s.find('sheet-template').element);
    await flush();
    expect(s.find('sheet-template-menu').element.closest('[data-stub]')?.getAttribute('data-stub')).toBe('IonModal');
    expect(s.find('sheet-template-menu-title').text()).toBe('Template');
  });

  it('an accepted one has «Convert into invoice» at the foot', async () => {
    const s = await openQuote({ ...DRAFT, status: 'accepted' });
    expect(s.placed('quote-sheet-convert')).toEqual(['foot']);
  });

  it('with room for the title «Save» stays in the bar, beside the sheet’s own «⋮»', async () => {
    crowded = false;
    const s = await openQuote();
    expect(s.placed('quote-sheet-save')).toEqual(['bar']);
    expect([s.find('sheet-more').exists(), s.find('topbar-more').exists()]).toEqual([true, false]);
  });
});

describe('the sheet of a manual invoice whose bar folds its actions on a tablet', () => {
  it('has the total and «Issue invoice» at the foot, not in «⋮», and «Save as template» in «⋮»', async () => {
    const s = await setup(InvoiceSheetPage, '/invoice/invoices/new');
    expect(s.placed('invoice-sheet-issue')).toEqual(['foot']);
    const rows = (await s.rows()).map((row) => row.id);
    expect(rows).toEqual(expect.arrayContaining(['sheet-template', 'sheet-template-keep']));
    expect(rows).not.toContain('invoice-sheet-issue');
    expect(s.find('sheet-more').exists()).toBe(false);
  });
});
