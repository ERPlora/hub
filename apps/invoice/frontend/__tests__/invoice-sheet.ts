// The sheet of a new manual invoice mounted for its tests (INVOICE-F03, F38): its series select and its customer search
// are stubs the test drives, and the business has answered (in Spain, in euros, unless `company` says another; `null`
// = not answered yet) with the territory's general rate of 21 %.
import type { SessionMe } from '@erplora/ui/shell';
import { AppPage } from '@erplora/ui/shell';

import type { Business } from '../../../../base/frontend/operations/business';
import RecipientFields from '../components/RecipientFields.vue';
import SheetLinesEditor from '../components/SheetLinesEditor.vue';
import WithholdingSelect from '../components/WithholdingSelect.vue';
import type { DraftLine } from '../components/lines';
import { plain } from '../lib/format';
import type { Recipient } from '../lib/recipient';
import InvoiceSheetPage from '../pages/InvoiceSheetPage.vue';
import { CustomerSearchStub, DEFAULTS, ISSUE, RECIPIENT, SeriesSelectStub, seriesPicker } from './invoice-create';
import { business, click, flush, mountInvoice } from './mount-invoice';

export interface SheetOptions {
  locale?: 'en' | 'es';
  company?: Partial<Business> | null;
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
  const beforeBack = () => m.wrapper.findComponent(AppPage).props('beforeBack') as () => Promise<boolean>;
  const issuedBodies = () => m.sent().filter((sent) => sent.path === ISSUE).map((sent) => sent.body as Record<string, unknown>);
  return { ...m, call, choose, text, recipient, rows, line, withhold, issue, fieldErrors, beforeBack, issuedBodies };
}

/** An invoice of 100 to Talleres Pérez SL in FACT, ready to issue. */
export async function readySheet(options: SheetOptions = {}) {
  const s = await setupSheet(options);
  await s.choose('FACT', 'F1');
  await s.recipient();
  await s.line('Course', '100');
  return s;
}
