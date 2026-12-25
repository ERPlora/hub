// The page of an issued invoice (INVOICE-F17, F18, F19, F05, F08): the A4 the server prints, framed as it is, with what
// can be done with it in the bar (print, download its PDF, email it, mark it as paid, rectify it, turn a ticket into a
// full invoice) and, above it, only what the A4 does not say: its status, its VeriFactu receipt, the documents it is
// linked with and when it was paid. It follows `invoice.invoice.get` live.
import { RELEASE_GRACE_MS } from '@erplora/ui/sdk';
import { AppPage } from '@erplora/ui/shell';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { INVOICE, OP, setup } from '../__tests__/invoice-document';
import { click, EMPLOYEE, errorFrame, flush, type MountOptions, OWNER } from '../__tests__/mount-invoice';
import PageFrame from '../../../../base/frontend/components/PageFrame.vue';
import InvoiceLinesTable from '../components/InvoiceLinesTable.vue';
import InvoicePaper from '../components/InvoicePaper.vue';
import RectifyModal from '../components/RectifyModal.vue';
import SubstituteModal from '../components/SubstituteModal.vue';
import { accessibleName } from '../../../../base/frontend/__tests__/mount-base';

const mocks = vi.hoisted(() => ({ confirm: vi.fn(), printFrame: vi.fn() }));
vi.mock('@erplora/ui/components', async (importOriginal) =>
  (await import('../../../../base/frontend/__tests__/confirm')).componentsConfirmingWith(importOriginal, mocks.confirm),
);
vi.mock('../../../../base/frontend/lib/print', () => ({ printFrame: mocks.printFrame }));
beforeEach(() => {
  mocks.confirm.mockReset();
  mocks.printFrame.mockReset();
});

const PAGE = '/api/invoice/invoices/page?invoice_id=i1';
/** What `invoice.invoice.print` answers when no system printer takes the page: the device prints it. */
const NO_PRINTER = { error: { code: 'invoice.no_printer', message: 'No system printer takes this invoice.' } };
const LINK = { invoice_type: 'F1', status: 'issued', issue_date: '2026-10-14', total_amount: 1210, can_open: true };

describe('InvoiceDocumentPage: what it shows', () => {
  it('follows invoice.invoice.get for its id; until it arrives, the shape of a sheet and nothing framed', async () => {
    const s = await setup();
    expect(s.params(OP)).toEqual([{ invoice_id: 'i1' }]);
    expect(s.find('invoice-document-loading').exists()).toBe(true);
    expect(s.src()).toBeNull();
    await s.show(INVOICE);
    expect(s.src()).toBe(PAGE);
  });

  it('is «Invoice <number>» with its status, and frames the A4 the server prints of it, the copy of a sale’s', async () => {
    const s = await setup();
    await s.show(INVOICE);
    expect(s.wrapper.findComponent(AppPage).props()).toMatchObject({ title: 'Invoice FACT-2026-000001', backHref: '/invoice/invoices' });
    expect(s.field('status')).toBe('Issued');
    expect(s.wrapper.findComponent(PageFrame).props('title')).toBe('Invoice FACT-2026-000001');
    await s.show({ ...INVOICE, source_type: 'sale' });
    expect(s.src()).toBe(`${PAGE}&duplicate=true`);
  });

  it('paints nothing of the invoice itself: no fields, no lines, no paper of its own and no Back of its own', async () => {
    const s = await setup();
    await s.show(INVOICE);
    await s.arrives();
    for (const piece of [InvoiceLinesTable, InvoicePaper]) expect(s.wrapper.findComponent(piece).exists()).toBe(false);
    expect(s.wrapper.text()).not.toContain('Talleres Pérez SL');
    expect(s.wrapper.text()).not.toContain('Course');
    expect(s.wrapper.find('[data-testid^="invoice-"][data-testid$="-back"]').exists()).toBe(false);
    expect(s.wrapper.find('.sheet-desk dl').exists()).toBe(false);
  });

  it('says «Overdue» instead of «Issued» once its due date has passed', async () => {
    const s = await setup();
    await s.show({ ...INVOICE, due_date: '2026-11-13', overdue: true, shown_status: 'overdue' });
    expect(s.field('status')).toBe('Overdue');
    expect(s.find('invoice-document-status').attributes('data-tone')).toBe('warning');
  });

  it('warns of a full invoice without the customer’s tax ID', async () => {
    const s = await setup();
    await s.show({ ...INVOICE, customer_tax_id: '' });
    expect(s.find('invoice-missing-tax-id').text()).toContain('This invoice has no customer tax ID: the receipt printer cannot print it as a full invoice.');
  });

  it('names what the A4 does not say: what it rectifies and what rectifies it, each opening its own page', async () => {
    const s = await setup();
    await s.show({
      ...INVOICE,
      invoice_type: 'R1',
      rectifies: { ...LINK, id: 'o1', number: 'FACT-2025-000009', status: 'cancelled' },
      rectifications: [{ ...LINK, id: 'r2', number: 'RECT-2026-000002', invoice_type: 'R1' }],
      can_mark_paid: false,
      can_rectify: false,
    });
    expect([s.field('rectifies'), s.field('rectifications')]).toEqual(['FACT-2025-000009', 'RECT-2026-000002']);
    const push = vi.spyOn(s.router, 'push');
    await click(s.find('invoice-document-rectifies-link').element);
    expect(push).toHaveBeenCalledWith('/invoice/invoices/o1');
    expect(s.find('invoice-document-mark-paid').exists()).toBe(false);
    expect(s.find('invoice-document-rectify').exists()).toBe(false);
  });

  it('names the quote it comes from without a link for whoever may not open it', async () => {
    const s = await setup();
    await s.show({ ...INVOICE, quote: { id: 'q1', number: 'PRE-2026-000001', can_open: false } });
    expect(s.field('quote')).toBe('PRE-2026-000001');
    expect(s.find('invoice-document-quote').find('a').exists()).toBe(false);
  });

  it('names the quote it comes from, the ticket it replaces or the invoice that replaced it, and when it was paid', async () => {
    const s = await setup();
    await s.show({
      ...INVOICE,
      quote: { id: 'q1', number: 'PRE-2026-000001', can_open: true },
      substituted_by: { ...LINK, id: 'f3', number: 'FACT-2026-000002', invoice_type: 'F3' },
      status: 'paid',
      paid_at: '2026-10-14T10:00:00Z',
      can_mark_paid: false,
    });
    expect([s.field('quote'), s.field('substituted-by')]).toEqual(['PRE-2026-000001', 'FACT-2026-000002']);
    expect(s.field('paid-at')).toMatch(/2026/);
    const push = vi.spyOn(s.router, 'push');
    await click(s.find('invoice-document-quote-link').element);
    expect(push).toHaveBeenCalledWith('/invoice/quotes/q1');
    await s.show({ ...INVOICE, substitutes: { ...LINK, id: 't1', number: 'T-2026-000004', invoice_type: 'F2' } });
    expect(s.field('substitutes')).toBe('T-2026-000004');
    expect(['quote', 'substituted-by', 'paid-at'].filter((name) => s.find(`invoice-document-${name}`).exists())).toEqual([]);
  });
});

describe('InvoiceDocumentPage: its actions', () => {
  it('«Print / PDF», «Download PDF», «Send by email», «Mark as paid» and «Rectify» are their icons alone, named and titled', async () => {
    const s = await setup();
    await s.show(INVOICE);
    const actions = ['print', 'pdf', 'email', 'mark-paid', 'rectify'].map((id) => {
      const button = s.find(`invoice-document-${id}`);
      return { shown: button.text(), name: accessibleName(button.element), tooltip: button.attributes('title') };
    });
    expect(actions).toEqual(
      ['Print / PDF', 'Download PDF', 'Send by email', 'Mark as paid', 'Rectify'].map((name) => ({ shown: '', name, tooltip: name })),
    );
  });

  it('«Print / PDF» waits for the A4 to arrive', async () => {
    const s = await setup();
    await s.show(INVOICE);
    expect(s.disabled('print')).toBe(true);
    await s.arrives();
    expect(s.disabled('print')).toBe(false);
  });

  it('«Print / PDF» asks the printing queue first and, when no printer takes it, prints the framed A4 on the device', async () => {
    const s = await setup();
    await s.show({ ...INVOICE, source_type: 'sale' });
    const frame = await s.arrives();
    s.answer(409, NO_PRINTER);
    await click(s.find('invoice-document-print').element);
    await flush();
    expect(s.sent().find((call) => call.path === '/api/invoice/invoices/print')?.body).toEqual({ invoice_id: 'i1', duplicate: true });
    expect(mocks.printFrame).toHaveBeenCalledExactlyOnceWith(frame);
  });

  it('«Mark as paid» asks and marks it; a refusal is said above the A4', async () => {
    const s = await setup();
    await s.show(INVOICE);
    mocks.confirm.mockResolvedValue(true);
    s.answer(409, { error: { code: 'invoice.cannot_mark_paid', message: 'This invoice cannot be marked as paid.' } });
    await click(s.find('invoice-document-mark-paid').element);
    await flush();
    expect(s.sent()).toEqual([{ method: 'POST', path: '/api/invoice/invoices/mark_paid', query: {}, body: { invoice_id: 'i1' } }]);
    expect(s.find('invoice-document-refusal').text()).toContain('This invoice cannot be marked as paid.');
  });

  it('«Rectify» opens its window; «Full invoice», with its words, only on a ticket that can be replaced, opens the new one', async () => {
    const s = await setup();
    await s.show(INVOICE);
    await click(s.find('invoice-document-rectify').element);
    expect(s.wrapper.findComponent(RectifyModal).props('open')).toBe(true);
    expect(s.find('invoice-document-substitute').exists()).toBe(false);
    await s.show({ ...INVOICE, invoice_type: 'F2', can_substitute: true });
    expect(s.field('substitute')).toBe('Full invoice');
    await click(s.find('invoice-document-substitute').element);
    const modal = s.wrapper.findComponent(SubstituteModal);
    expect(modal.props('open')).toBe(true);
    const replace = vi.spyOn(s.router, 'push');
    modal.vm.$emit('substituted', { id: 'f3', number: 'FACT-2026-000002' });
    await flush();
    expect(replace).toHaveBeenCalledWith('/invoice/invoices/f3');
  });

  it('an employee marks as paid but does not rectify', async () => {
    const s = await setup({ session: EMPLOYEE });
    await s.show(INVOICE);
    expect(s.find('invoice-document-mark-paid').exists()).toBe(true);
    expect(s.find('invoice-document-rectify').exists()).toBe(false);
    expect(s.wrapper.findComponent(RectifyModal).exists()).toBe(false);
  });
});

describe('InvoiceDocumentPage: the states of the screen', () => {
  it('an invoice that is not there says «Invoice not found», and frames nothing', async () => {
    const s = await setup();
    s.call.push(errorFrame(s.subId(OP), 'invoice.not_found'));
    await flush();
    expect(s.find('invoice-document-load-error').text()).toContain('Invoice not found');
    expect(s.wrapper.findComponent(PageFrame).exists()).toBe(false);
  });

  it('another failure says it could not be loaded', async () => {
    const s = await setup();
    s.call.push(errorFrame(s.subId(OP), 'invoice.boom'));
    await flush();
    expect(s.find('invoice-document-load-error').text()).toContain('The invoice could not be loaded');
  });

  it('with the app off here or without the right to look, says so alone, with no sheet waiting below', async () => {
    for (const code of ['app_inactive', 'permission_denied']) {
      const s = await setup();
      s.call.push(errorFrame(s.subId(OP), code));
      await flush();
      expect(s.wrapper.findComponent(PageFrame).exists(), code).toBe(false);
      s.wrapper.unmount();
    }
  });

  it('speaks Spanish', async () => {
    const s = await setup({ locale: 'es' });
    await s.show(INVOICE);
    expect(s.wrapper.findComponent(AppPage).props('title')).toBe('Factura FACT-2026-000001');
    expect([s.field('status'), accessibleName(s.find('invoice-document-print').element), accessibleName(s.find('invoice-document-mark-paid').element)]).toEqual([
      'Emitida',
      'Imprimir / PDF',
      'Marcar pagada',
    ]);
  });
});

describe('InvoiceDocumentPage: its VeriFactu record (INVOICE-F17, F18; VERIFACTU-F19)', () => {
  type Mounted = Awaited<ReturnType<typeof setup>>;
  const RECORD_OP = 'verifactu.record.by_invoice';
  const WITH_VERIFACTU = { ...OWNER, permissions: [...OWNER.permissions, 'verifactu.view_record'], apps: [{ label: 'verifactu', state: 'on' as const }] };
  const RECORD = {
    id: 'r1',
    invoice_id: 'i1',
    invoice_number: 'FACT-2026-000001',
    record_type: 'alta',
    invoice_type: 'F1',
    sequence: 1,
    environment: 'production',
    status: 'accepted',
    fingerprint: 'ABC',
    qr_url: 'https://www2.agenciatributaria.gob.es/wlpl/TIKE-CONT/ValidarQR?nif=B12345674',
    qr_svg: 'data:image/svg+xml;base64,PHN2Zy8+',
    csv: 'A-ZGTHW2SE4KQ8B2',
  };

  /** The invoice and its record on the same stream, from the first one: no reopen (an aborted stream). */
  async function withRecord(options: MountOptions = {}) {
    const s = await setup({ session: WITH_VERIFACTU, ...options });
    await s.show(INVOICE);
    // Past the SDK's 150 ms debounce: had the record been asked for later, the stream would have reopened.
    await s.reopen();
    expect(s.net.streams).toHaveLength(1);
    return s;
  }

  it('waits for the record before framing the A4, then frames it with its QR and says its receipt above it', async () => {
    const s = await withRecord();
    expect(s.params(RECORD_OP)).toEqual([{ invoice_id: 'i1' }]);
    expect(s.src()).toBeNull();
    await s.result(RECORD_OP, { record: RECORD });
    expect(s.src()).toBe(PAGE);
    expect(s.find('invoice-verifactu-csv').text()).toBe('CSV: A-ZGTHW2SE4KQ8B2');
  });

  it('without a record yet frames the A4 without a QR, and frames it again once the record arrives', async () => {
    const s = await withRecord();
    await s.result(RECORD_OP, { record: null });
    expect(s.src()).toBe(PAGE);
    expect(s.find('invoice-verifactu').exists()).toBe(false);
    await s.arrives();
    expect(s.find('invoice-document-loading').exists()).toBe(false);
    await s.result(RECORD_OP, { record: RECORD }, {}, 2);
    expect(s.find('invoice-document-loading').exists()).toBe(true);
    expect(s.disabled('print')).toBe(true);
    expect(s.src()).toBe(PAGE);
  });

  it('asks nothing with VeriFactu off or without the right to read its records, and frames the A4 at once', async () => {
    for (const session of [OWNER, { ...WITH_VERIFACTU, permissions: OWNER.permissions }]) {
      const s = await setup({ session });
      await s.show(INVOICE);
      await s.reopen();
      expect(s.params(RECORD_OP)).toEqual([]);
      expect(s.src()).toBe(PAGE);
      s.wrapper.unmount();
    }
  });

  it('an invoice it cannot find, someone else’s to an employee, says only «Invoice not found» and stops asking its record', async () => {
    // Whichever comes first: the record's answer (a receipt, or the not found the server gives it) or the invoice's.
    const receipt = (s: Mounted) => s.result(RECORD_OP, { record: RECORD });
    const refused = async (s: Mounted) => {
      s.call.push(errorFrame(s.subId(RECORD_OP), 'invoice.not_found'));
      await flush();
    };
    for (const first of [receipt, refused, null]) {
      const s = await setup({ session: WITH_VERIFACTU });
      if (first) await first(s);
      s.call.push(errorFrame(s.subId(OP), 'invoice.not_found'));
      await flush();
      expect(s.find('invoice-document-load-error').text()).toContain('Invoice not found');
      expect([s.find('invoice-verifactu').exists(), s.find('invoice-document-record-error').exists()]).toEqual([false, false]);
      await s.clock.advance(RELEASE_GRACE_MS);
      expect(s.params(RECORD_OP)).toEqual([]);
      s.wrapper.unmount();
    }
  });

  it('says nothing of its record before the invoice is there, whichever answer comes first', async () => {
    const s = await setup({ session: WITH_VERIFACTU });
    await s.result(RECORD_OP, { record: RECORD });
    expect(s.find('invoice-verifactu').exists()).toBe(false);
    await s.show(INVOICE);
    expect(s.find('invoice-verifactu-csv').text()).toBe('CSV: A-ZGTHW2SE4KQ8B2');
    const failed = await setup({ session: WITH_VERIFACTU });
    failed.call.push(errorFrame(failed.subId(RECORD_OP), 'verifactu.boom'));
    await flush();
    expect(failed.find('invoice-document-record-error').exists()).toBe(false);
    await failed.show(INVOICE);
    expect(failed.find('invoice-document-record-error').exists()).toBe(true);
  });

  it('a record it cannot read shows no A4 and prints nothing: an invoice never goes without its QR', async () => {
    const s = await withRecord();
    s.call.push(errorFrame(s.subId(RECORD_OP), 'verifactu.boom'));
    await flush();
    expect(s.wrapper.findComponent(PageFrame).exists()).toBe(false);
    expect(s.find('invoice-document-record-error').text()).toContain('Its VeriFactu record could not be read');
    expect(s.disabled('print')).toBe(true);
  });
});
