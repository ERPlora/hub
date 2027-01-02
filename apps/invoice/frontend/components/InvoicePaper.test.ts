// The A4 paper of an invoice (INVOICE-F18; the old `<ok-invoice>` and the server's
// `templates/invoice/invoice.html`, same layout): the issuer and the document block (title by kind,
// «Copy» on a reprint, number, date and, when it differs, the operation date), «Bill to», the lines, the
// breakdown with its bases, the totals and the note of what it rectifies — in the page's language.
import { PaperQrImage } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';

import { invoiceLine } from '../__tests__/invoice-line';
import { mountInvoice } from '../__tests__/mount-invoice';
import { plain } from '../lib/format';
import type { InvoiceOut } from '../../../../frontend/generated/operation-types/invoice';
import InvoicePaper from './InvoicePaper.vue';
import source from './InvoicePaper.vue?raw';

const INVOICE = {
  id: 'i1',
  number: 'FACT-2026-000001',
  invoice_type: 'F1',
  issue_date: '2026-10-14',
  operation_date: '2026-10-13',
  issuer_name: 'Peluquería Ana SL',
  issuer_tax_id: 'B12345674',
  issuer_vat_number: 'B12345674',
  issuer_address: 'Calle Mayor 1, 28001 Madrid (Madrid)',
  customer_name: 'Talleres Pérez SL',
  customer_tax_id: 'B12345674',
  customer_address: 'Calle Luna 3',
  customer_country: '',
  notes: 'Thanks',
  customer_contact: '',
  blocks: [],
  description: '',
  rectifies: null,
  base_amount: 2000,
  tax_amount: 420,
  total_amount: 2420,
  withholding_rate: null,
  withholding_amount: 0,
  payable_amount: 2420,
  payment_method: '',
  payment_iban: '',
  currency: 'EUR',
  currency_decimals: 2,
  tax_breakdown: [{ tax: 'vat', regime: '01', qualification: 'subject', exempt_reason: '', rate: '21.00', surcharge_rate: '0.00', base: 2000, quota: 420, surcharge_quota: 0 }],
  lines: [invoiceLine()],
} as unknown as InvoiceOut;

async function setup(props: Record<string, unknown> = {}, locale: 'en' | 'es' = 'en') {
  const m = await mountInvoice(InvoicePaper, { props: { invoice: INVOICE, ...props }, locale });
  const text = (testid: string) => plain(m.find(testid).text());
  return { ...m, text };
}

describe('InvoicePaper', () => {
  it.each([['en', 'Germany'], ['es', 'Alemania']] as const)('says in %s the country of a customer abroad by its name', async (locale, country) => {
    const german = { ...INVOICE, customer_address: 'Königstraße 5, 70173 Stuttgart', customer_country: 'DE' };
    const s = await setup({ invoice: german }, locale);
    expect(s.text('invoice-paper-country')).toBe(country);
    expect((await setup({}, locale)).find('invoice-paper-country').exists()).toBe(false);
  });

  it('is the A4 sheet: issuer, document block, bill to, lines, breakdown, totals and note', async () => {
    const s = await setup();
    expect(s.text('invoice-paper-issuer')).toContain('Peluquería Ana SL');
    expect(s.text('invoice-paper-issuer')).toContain('Tax ID: B12345674');
    expect(s.text('invoice-paper-title')).toBe('Invoice');
    expect(s.find('invoice-paper-copy').exists()).toBe(false);
    expect(s.text('invoice-paper-number')).toBe('FACT-2026-000001');
    expect(s.text('invoice-paper-date')).toBe('10/14/2026');
    expect(s.text('invoice-paper-operation-date')).toBe('10/13/2026');
    expect(s.text('invoice-paper-bill-to')).toContain('Talleres Pérez SL');
    expect(s.wrapper.findAll('[data-testid="invoice-paper-line"]').map((row) => row.findAll('td').map((td) => plain(td.text())))).toEqual([
      ['Course', '2', '€10.00', '21%', '€20.00'],
    ]);
    expect(s.text('invoice-paper-taxes')).toContain('VAT 21% (€20.00)');
    expect(s.text('invoice-paper-total')).toBe('€24.20');
    expect(s.text('invoice-paper-note')).toBe('Thanks');
  });

  it('prints each unit price WITHOUT VAT (up to four decimals) and a discount apart (RD 1619/2012 art. 6.1.f)', async () => {
    const discounted = {
      ...INVOICE,
      lines: [
        { ...INVOICE.lines[0], unit_price: '1000.00', discount_amount: 200, base_amount: 1800, tax_amount: 378, total_amount: 2178 },
        { ...INVOICE.lines[0], id: 'l2', description: 'Gum', quantity: '3.000', unit_price: '41.32', discount_amount: 0, base_amount: 124, tax_amount: 26, total_amount: 150 },
      ],
    } as unknown as InvoiceOut;
    const s = await setup({ invoice: discounted });
    const headers = s.wrapper.findAll('.invoice-paper__lines th').map((th) => plain(th.text()));
    expect(headers).toEqual(['Description', 'Qty', 'Price', 'Disc.', 'Tax', 'Amount']);
    expect(s.wrapper.findAll('[data-testid="invoice-paper-line"]').map((row) => row.findAll('td').map((td) => plain(td.text())))).toEqual([
      ['Course', '2', '€10.00', '€2.00', '21%', '€18.00'],
      ['Gum', '3', '€0.4132', '', '21%', '€1.24'],
    ]);
    const es = await setup({ invoice: discounted }, 'es');
    expect(es.wrapper.findAll('[data-testid="invoice-paper-line"]')[1].findAll('td').map((td) => plain(td.text()))[2]).toBe('0,4132 €');
  });

  it('prints a section with its subtotal and a note among the lines, without their zero figures', async () => {
    const empty = { quantity: '0', unit_price: '0', tax_rate: '0', base_amount: 0, tax_amount: 0, total_amount: 0 };
    const lines = [{ ...INVOICE.lines[0], id: 's0', position: 0, kind: 'section', description: 'Kitchen', subtotal: 2000, ...empty }, INVOICE.lines[0]];
    const s = await setup({ invoice: { ...INVOICE, lines: [...lines, { ...lines[0], id: 'n2', position: 2, kind: 'note', description: 'Tiles apart', subtotal: null }] } });
    expect(s.text('invoice-paper-line-section')).toBe('Kitchen');
    expect(s.wrapper.findAll('[data-testid="invoice-paper-line-subtotal"] td').map((td) => plain(td.text()))).toEqual(['Subtotal', '€20.00']);
    expect(s.text('invoice-paper-line-note')).toBe('Tiles apart');
    expect(s.wrapper.findAll('[data-testid="invoice-paper-line"]')).toHaveLength(1);
  });

  it('prints whom it is addressed to under the customer, and its blocks above the lines and under the totals', async () => {
    const blocks = [{ kind: 'text', title: 'Object', body: 'Kitchen' }, { kind: 'lines' }, { kind: 'annex', title: 'Plans', body: 'Floor 1' }];
    const s = await setup({ invoice: { ...INVOICE, customer_contact: 'Marta Ruiz', blocks } });
    expect(s.text('invoice-paper-contact')).toBe('Attention of: Marta Ruiz');
    const at = (testid: string) => s.find(testid).element;
    const follows = (first: string, then: string) => !!(at(first).compareDocumentPosition(at(then)) & Node.DOCUMENT_POSITION_FOLLOWING);
    const titles = (testid: string) => s.find(testid).findAll('[data-testid="document-block-title"]').map((title) => title.text());
    expect([titles('invoice-paper-blocks-before'), titles('invoice-paper-blocks-after')]).toEqual([['Object'], ['Plans']]);
    expect(s.find('invoice-paper-blocks-after').find('[data-testid="document-block-annex"]').exists()).toBe(true);
    expect(follows('invoice-paper-blocks-before', 'invoice-paper-line')).toBe(true);
    expect(follows('invoice-paper-total', 'invoice-paper-blocks-after')).toBe(true);
    expect(follows('invoice-paper-blocks-after', 'invoice-paper-note')).toBe(true);
    expect((await setup({ invoice: { ...INVOICE, customer_contact: 'Marta Ruiz', blocks } }, 'es')).text('invoice-paper-contact')).toBe('A la atención de: Marta Ruiz');
  });

  it('without a contact nor blocks prints neither', async () => {
    const s = await setup();
    expect(s.find('invoice-paper-contact').exists()).toBe(false);
    expect(s.find('invoice-paper-blocks-before').exists()).toBe(false);
    expect(s.find('invoice-paper-blocks-after').exists()).toBe(false);
  });

  it('prints the issuer’s tax ID as the server composes it: ERPlora’s EU VAT number, not the one VeriFactu gets', async () => {
    const erplora = { ...INVOICE, issuer_tax_id: 'B27593136', issuer_vat_number: 'ESB27593136' };
    expect((await setup({ invoice: erplora })).text('invoice-paper-issuer')).toContain('Tax ID: ESB27593136');
    expect((await setup({ invoice: erplora }, 'es')).text('invoice-paper-issuer')).toContain('NIF: ESB27593136');
  });

  it('prints when it falls due, only if it does', async () => {
    expect((await setup()).find('invoice-paper-due-date').exists()).toBe(false);
    const due = { ...INVOICE, due_date: '2026-11-13' };
    const s = await setup({ invoice: due });
    expect(s.text('invoice-paper-due-date')).toBe('11/13/2026');
    expect(s.find('invoice-paper-due-date').element.previousElementSibling?.textContent).toBe('Due date');
    const es = await setup({ invoice: due }, 'es');
    expect(es.text('invoice-paper-due-date')).toBe('13/11/2026');
    expect(es.find('invoice-paper-due-date').element.previousElementSibling?.textContent).toBe('Vencimiento');
  });

  it('prints how it is paid after its due date, only what it says', async () => {
    expect((await setup()).find('invoice-paper-payment-method').exists()).toBe(false);
    expect((await setup()).find('invoice-paper-payment-iban').exists()).toBe(false);
    const paid = { ...INVOICE, due_date: '2026-11-13', payment_method: 'Bank transfer', payment_iban: 'ES91 2100 0418 4502 0005 1332' };
    const s = await setup({ invoice: paid });
    const label = (testid: string) => s.find(testid).element.previousElementSibling?.textContent;
    expect([s.text('invoice-paper-payment-method'), label('invoice-paper-payment-method')]).toEqual(['Bank transfer', 'Payment method']);
    expect([s.text('invoice-paper-payment-iban'), label('invoice-paper-payment-iban')]).toEqual(['ES91 2100 0418 4502 0005 1332', 'IBAN']);
    expect(label('invoice-paper-payment-method')).not.toBe(label('invoice-paper-due-date'));
    expect(s.find('invoice-paper-due-date').element.nextElementSibling?.nextElementSibling?.textContent).toBe('Bank transfer');
    const es = await setup({ invoice: { ...paid, payment_iban: '' } }, 'es');
    expect(es.find('invoice-paper-payment-method').element.previousElementSibling?.textContent).toBe('Forma de pago');
    expect(es.find('invoice-paper-payment-iban').exists()).toBe(false);
  });

  it('prints what is withheld and what is left to collect after its total, only if something is', async () => {
    const rows = (s: Awaited<ReturnType<typeof setup>>) => s.find('invoice-paper-taxes').findAll('tr').map((tr) => tr.findAll('td').map((td) => plain(td.text())));
    const withheld = { ...INVOICE, withholding_rate: '15.00', withholding_amount: 300, payable_amount: 2120 };
    expect(rows(await setup({ invoice: withheld })).slice(-3)).toEqual([
      ['TOTAL', '€24.20'],
      ['IRPF withholding 15%', '-€3.00'],
      ['Amount due', '€21.20'],
    ]);
    expect(rows(await setup({ invoice: withheld }, 'es')).slice(-2)).toEqual([
      ['Retención IRPF 15 %', '-3,00 €'],
      ['Total a pagar', '21,20 €'],
    ]);
    expect(rows(await setup()).at(-1)).toEqual(['TOTAL', '€24.20']);
  });

  it('a ticket is a simplified invoice without «Bill to»; a reprint says «Copy»', async () => {
    const s = await setup({ invoice: { ...INVOICE, invoice_type: 'F2', customer_name: '', customer_tax_id: '' }, duplicate: true });
    expect(s.text('invoice-paper-title')).toBe('Simplified invoice');
    expect(s.text('invoice-paper-copy')).toBe('Copy');
    expect(s.find('invoice-paper-bill-to').exists()).toBe(false);
  });

  it('a rectifying invoice names what it rectifies and why', async () => {
    const s = await setup({ invoice: { ...INVOICE, invoice_type: 'R1', description: 'Wrong price', rectifies: { id: 'o', number: 'FACT-2026-000001' } } });
    expect(s.text('invoice-paper-title')).toBe('Rectifying invoice');
    expect(s.text('invoice-paper-note')).toBe('Rectifies invoice FACT-2026-000001. Reason: Wrong price');
  });

  it('with its VeriFactu record carries the AEAT’s QR on top, in the AEAT’s words (Orden HAC/1177/2024, art. 21)', async () => {
    const s = await setup({ record: { qr_svg: 'data:image/svg+xml;base64,PHN2Zy8+', qr_url: 'https://prewww2.aeat.es/wlpl/TIKE-CONT/ValidarQR?nif=B12345674' } });
    const qr = s.find('invoice-paper-qr');
    expect(qr.text()).toContain('QR tributario:');
    expect(qr.text()).toContain('VERI*FACTU');
    // Drawn by the ticket's piece, PaperQrImage, whose test in @erplora/ui measures it against the AEAT's 30 to 40 mm.
    expect(qr.findComponent(PaperQrImage).props()).toEqual({
      src: 'data:image/svg+xml;base64,PHN2Zy8+',
      alt: 'https://prewww2.aeat.es/wlpl/TIKE-CONT/ValidarQR?nif=B12345674',
    });
    // The QR is the first thing of the sheet, as on the server's paper.
    expect(s.wrapper.find('[data-testid="invoice-paper"]').element.firstElementChild?.getAttribute('data-testid')).toBe('invoice-paper-qr');
  });

  it('shows the logo and the colour of its template, as the server’s A4', async () => {
    const s = await setup({ look: { color: '#aa3300', logo: 'data:image/webp;base64,AAAA' } });
    expect(s.find('invoice-paper-logo').attributes()).toMatchObject({ src: 'data:image/webp;base64,AAAA', alt: '' });
    expect((s.find('invoice-paper').element as HTMLElement).style.getPropertyValue('--invoice-paper-color')).toBe('#aa3300');
  });

  it('its title and its total take that colour', () => {
    for (const rule of [/\.invoice-paper__title \{[^}]*\}/, /\.invoice-paper__grand \.invoice-paper__num \{[^}]*\}/]) {
      expect(source.match(rule)?.[0]).toContain('color: var(--invoice-paper-color);');
    }
  });

  it('without a logo shows none', async () => {
    const s = await setup({ look: { color: '#0091ce', logo: '' } });
    expect(s.find('invoice-paper-logo').exists()).toBe(false);
  });

  it('without a record carries no QR', async () => {
    expect((await setup()).find('invoice-paper-qr').exists()).toBe(false);
    expect((await setup({ record: null })).find('invoice-paper-qr').exists()).toBe(false);
  });

  it('speaks Spanish', async () => {
    const s = await setup({ duplicate: true }, 'es');
    expect([s.text('invoice-paper-title'), s.text('invoice-paper-copy'), s.text('invoice-paper-date')]).toEqual(['Factura', 'Copia', '14/10/2026']);
    expect(s.text('invoice-paper-bill-to')).toContain('Facturar a');
    expect(s.text('invoice-paper-total')).toBe('24,20 €');
  });

  // The browser measures it in tests/e2e/invoice-sale.spec.ts and invoice-public-page.spec.ts.
  it('printed in a browser, the invoice fills the sheet: it brings the stylesheet that takes the page margin away', () => {
    expect(source).toMatch(/import '(\.\.\/)+base\/frontend\/lib\/print-no-page-margin\.css';/);
  });
});
