// The sheet of a new manual invoice mounted for its tests (INVOICE-F03, F38): its series select and its customer search
// are stubs the test drives, and the business has answered (in Spain, in euros, unless `company` says another; `null`
// = not answered yet) with the territory's general rate of 21 %. Also the sheet of an accepted quote's invoice
// (INVOICE-F35), opened from the quote `q1`, whose customer's card the API answers.
import type { SessionMe } from '@erplora/ui/shell';
import { AppPage, unsavedOn } from '@erplora/ui/shell';

import { withMenu } from '../../../../base/frontend/__tests__/app-menu';

import type { BusinessOut } from '../../../../frontend/generated/operation-types/base';
import RecipientFields from '../components/RecipientFields.vue';
import SheetLinesEditor from '../components/SheetLinesEditor.vue';
import WithholdingSelect from '../components/WithholdingSelect.vue';
import type { DraftLine } from '../components/lines';
import { plain } from '../lib/format';
import type { Recipient } from '../lib/recipient';
import type { QuoteOut } from '../../../../frontend/generated/operation-types/invoice';
import InvoiceSheetPage from '../pages/InvoiceSheetPage.vue';
import { CustomerSearchStub, DEFAULTS, ISSUE, RECIPIENT, SeriesSelectStub, seriesPicker } from './invoice-create';
import { business, click, flush, mountInvoice, OWNER } from './mount-invoice';
import { QUOTE } from './quote';

export interface SheetOptions {
  locale?: 'en' | 'es';
  company?: Partial<BusinessOut> | null;
  session?: SessionMe;
}

export async function setupSheet(options: SheetOptions = {}) {
  const m = await mountInvoice(InvoiceSheetPage, {
    path: '/invoice/invoices/new',
    locale: options.locale,
    session: options.session,
    stubs: { SeriesSelect: SeriesSelectStub, CustomerSearch: CustomerSearchStub },
  });
  const call = await m.live();
  if (options.company !== null) await m.result('base.business.get', business(options.company ?? {}));
  await m.result(DEFAULTS, { tax_rate: '21.00' });
  const choose = seriesPicker(m);
  const text = (testid: string) => plain(m.find(testid).text());
  async function recipient(value: Recipient = RECIPIENT): Promise<void> {
    m.wrapper.findComponent(RecipientFields).vm.$emit('update:modelValue', value);
    await flush();
  }
  async function rows(lines: DraftLine[]): Promise<void> {
    m.wrapper.findComponent(SheetLinesEditor).vm.$emit('update:lines', lines);
    await flush();
  }
  const line = (description: string, price: string, { quantity = '1', taxRate = '21' } = {}) =>
    rows([{ uid: 1, kind: 'item', description, quantity, price, taxRate }]);
  async function withhold(rate: number | null): Promise<void> {
    m.wrapper.findComponent(WithholdingSelect).vm.$emit('update:modelValue', rate);
    await flush();
  }
  async function issue(): Promise<void> {
    await click(m.find('invoice-sheet-issue').element);
    await flush();
  }
  const fieldErrors = () => m.wrapper.findComponent(RecipientFields).props('fieldErrors') as Record<string, string>;
  /** Whether leaving the sheet would ask «Discard changes?» first. */
  const holds = () => unsavedOn(m.wrapper.findComponent(AppPage).element);
  const issuedBodies = () => m.sent().filter((sent) => sent.path === ISSUE).map((sent) => sent.body as Record<string, unknown>);
  return { ...m, call, choose, text, recipient, rows, line, withhold, issue, fieldErrors, holds, issuedBodies };
}

/** An invoice of 100 to Talleres Pérez SL in FACT, ready to issue. */
export async function readySheet(options: SheetOptions = {}) {
  const s = await setupSheet(options);
  await s.choose('FACT', 'F1');
  await s.recipient();
  await s.line('Course', '100');
  return s;
}

/** The accepted quote `q1`, with «Attention of», a footnote and a free block under its table. */
export const ACCEPTED: QuoteOut = {
  ...QUOTE,
  status: 'accepted',
  customer_contact: 'Luis Lema',
  blocks: [{ kind: 'lines', title: '', body: '' }, { kind: 'text', title: 'Scope', body: 'Two days' }],
};
export const QUOTE_CARD = { id: 'c1', name: 'Luis Lema', company_name: 'Reformas Lema SL', tax_id: 'B76543214', address: 'Calle Mar 2', postal_code: '15001', city: 'A Coruña', country: 'ES' };
export const CONVERT = '/api/invoice/quotes/convert';
const QUOTE_MAKER = withMenu('invoice', { ...OWNER, permissions: [...OWNER.permissions, 'invoice.view_quote', 'invoice.add_quote'] });

/** The sheet of the invoice of `q1`; with `quote: false` the quote has not answered yet, else it has and FACT is picked. */
export async function setupQuoteSheet(options: { locale?: 'en' | 'es'; quote?: boolean; doc?: QuoteOut } = {}) {
  const m = await mountInvoice(InvoiceSheetPage, {
    path: '/invoice/quotes/q1/invoice',
    props: { quoteId: 'q1' },
    session: QUOTE_MAKER,
    locale: options.locale,
    stubs: { SeriesSelect: SeriesSelectStub, CustomerSearch: CustomerSearchStub },
    answers: { '/api/customer/customers/detail': [200, QUOTE_CARD] },
  });
  const call = await m.live();
  await m.result('base.business.get', business());
  await m.result(DEFAULTS, { tax_rate: '21.00' });
  if (options.quote !== false) {
    await m.result('invoice.quote.get', options.doc ?? ACCEPTED);
    await flush();
    await seriesPicker(m)('FACT', 'F1');
  }
  const text = (testid: string) => plain(m.find(testid).text());
  const page = () => m.wrapper.findComponent(AppPage);
  async function issue(answer: [number, unknown]): Promise<unknown> {
    m.answerBy({ [CONVERT]: answer });
    await click(m.find('invoice-sheet-issue').element);
    await flush();
    return m.sent().find((sent) => sent.path === CONVERT)?.body;
  }
  return { ...m, call, text, page, issue };
}
