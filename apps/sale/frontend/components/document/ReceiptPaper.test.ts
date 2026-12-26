// The ticket of a sale as it prints (SALE-F29; the old `ok-receipt`): the business as the server names it
// (`sale.letterhead.get`: name, lines, tax ID; hub#458), «DUPLICATE» on every reprint, the number and the date and time, the customer, the lines («qty × unit price», a gift
// «(On the house)», the note), «Subtotal», the VAT rows by rate from the sale's breakdown, «TOTAL», the
// payment rows and «Change», the discount already applied and the footer. With VeriFactu's record of its
// fiscal document, the fiscal QR: «Tax QR:» over it, «VERI*FACTU» under it and how to check it, or the AEAT's CSV.
import { formatDateTime, PaperQrImage } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';

import { mountSale } from '../../__tests__/mount-sale';
import { plain } from '../../lib/format';
import { LETTERHEAD, saleOut, SETTINGS, SUBJECT_VAT } from './__tests__/fixtures';
import ReceiptPaper from './ReceiptPaper.vue';
import source from './ReceiptPaper.vue?raw';

/** What a person reads in `el`: its texts in order, one space apart (cells and lines are blocks). */
function words(el: Element): string {
  const out: string[] = [];
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = plain(node.textContent ?? '').replace(/\s+/g, ' ').trim();
    if (text) out.push(text);
  }
  return out.join(' ');
}

async function paper(props: Record<string, unknown>, locale: 'en' | 'es' = 'es') {
  const m = await mountSale(ReceiptPaper, { props: { letterhead: LETTERHEAD, ...props }, locale });
  const text = (testid: string) => plain(m.find(testid).text());
  const all = (testid: string) => m.wrapper.findAll(`[data-testid="${testid}"]`).map((el) => words(el.element));
  return { ...m, text, all };
}

describe('ReceiptPaper', () => {
  it('heads with the business as the server names it: its name, its lines and its tax ID, on a ticket too', async () => {
    const s = await paper({ sale: saleOut(), settings: SETTINGS });
    expect(s.text('sale-receipt-name')).toBe('Bar Pepe S.L.');
    expect(s.all('sale-receipt-address')).toEqual(['Calle Mayor 1, 28001 Madrid (Madrid)', 'Tel. 600 000 000']);
    expect(s.text('sale-receipt-tax-id')).toBe('NIF: B12345674');
    const en = await paper({ sale: saleOut(), settings: SETTINGS }, 'en');
    expect(en.text('sale-receipt-tax-id')).toBe('Tax ID: B12345674');
  });

  it('a business without a tax ID yet prints no tax ID line, and invents no name', async () => {
    const s = await paper({ sale: saleOut(), letterhead: { sale_id: 's1', name: 'Bar Ana', tax_id: '', lines: [] } });
    expect(s.text('sale-receipt-name')).toBe('Bar Ana');
    expect(s.find('sale-receipt-tax-id').exists()).toBe(false);
    expect(s.find('sale-receipt-address').exists()).toBe(false);
  });

  it('a full invoice says the tax details of its customer; a ticket says none', async () => {
    const recipient = { customer_name: 'Javier Gomez Ruiz', customer_tax_id: '76543210S', customer_address: 'Calle Real 2' };
    const s = await paper({ sale: saleOut({ document_type: 'invoice', ...recipient }) });
    expect(s.text('sale-receipt-customer')).toBe('Cliente: Javier Gomez Ruiz');
    expect(s.text('sale-receipt-customer-tax-id')).toBe('NIF: 76543210S');
    expect(s.text('sale-receipt-customer-address')).toBe('Domicilio: Calle Real 2');
    const en = await paper({ sale: saleOut({ document_type: 'invoice', ...recipient }) }, 'en');
    expect(en.text('sale-receipt-customer-tax-id')).toBe('Tax ID: 76543210S');
    expect(en.text('sale-receipt-customer-address')).toBe('Address: Calle Real 2');
    const ticket = await paper({ sale: saleOut({ customer_name: 'Lucía' }) });
    expect(ticket.find('sale-receipt-customer-tax-id').exists()).toBe(false);
    expect(ticket.find('sale-receipt-customer-address').exists()).toBe(false);
    // As the printed paper (`paper.receipt`): the recipient's details belong to an invoice, never to a ticket.
    const carried = await paper({ sale: saleOut({ document_type: 'ticket', ...recipient }) });
    expect(carried.find('sale-receipt-customer-tax-id').exists()).toBe(false);
    expect(carried.find('sale-receipt-customer-address').exists()).toBe(false);
  });

  it('a sale charged as an invoice is titled «Invoice» and numbered «No.», never «Receipt»', async () => {
    const s = await paper({ sale: saleOut({ document_type: 'invoice' }), settings: SETTINGS });
    expect(s.text('sale-receipt-title')).toBe('Factura');
    expect(s.text('sale-receipt-number')).toBe('Nº: 20261014-0007');
    const en = await paper({ sale: saleOut({ document_type: 'invoice' }), settings: SETTINGS }, 'en');
    expect([en.text('sale-receipt-title'), en.text('sale-receipt-number')]).toEqual(['Invoice', 'No.: 20261014-0007']);
    const ticket = await paper({ sale: saleOut(), settings: SETTINGS });
    expect(ticket.find('sale-receipt-title').exists()).toBe(false);
    expect(ticket.text('sale-receipt-number')).toBe('Tique: 20261014-0007');
  });

  it('prints the number Invoicing gave it: «Invoice <series number>» or the ticket’s, never the sale’s', async () => {
    const invoice = saleOut({ document_type: 'invoice', invoice_status: 'issued', invoice_type: 'F1', invoice_number: 'FACT-2026-000012' });
    const s = await paper({ sale: invoice, settings: SETTINGS });
    expect([s.text('sale-receipt-title'), s.text('sale-receipt-number')]).toEqual(['Factura', 'Factura: FACT-2026-000012']);
    const en = await paper({ sale: invoice, settings: SETTINGS }, 'en');
    expect(en.text('sale-receipt-number')).toBe('Invoice: FACT-2026-000012');
    const ticket = saleOut({ invoice_status: 'issued', invoice_type: 'F2', invoice_number: 'TICKET-2026-000031' });
    expect((await paper({ sale: ticket, settings: SETTINGS })).text('sale-receipt-number')).toBe('Tique: TICKET-2026-000031');
  });

  // The paper is 80 mm whatever the screen: «Receipt: TICKET-2026-000004» and «Nov 3, 2026, 2:08 PM» do not
  // fit side by side, and the number broke at its hyphens («TICKET-2026-» / «000004»). The browser measures it in
  // tests/e2e/sale-fiscal-qr.spec.ts (three sizes and the printed copy); here, the rules that hold it (hub#695).
  it('never splits the number: it holds on one line and the date and time go right under it when both do not fit (hub#695)', async () => {
    const ticket = saleOut({ invoice_status: 'issued', invoice_type: 'F2', invoice_number: 'TICKET-2026-000004' });
    const s = await paper({ sale: ticket, settings: SETTINGS });
    expect(s.find('sale-receipt-number').find('.sale-receipt__number').text()).toBe('TICKET-2026-000004');
    const css = source.replace(/\s+/g, ' ');
    expect(css).toMatch(/\.sale-receipt__number \{[^}]*white-space: nowrap;/);
    // Wrapped, the date is the paper's next line: no blank row between them.
    expect(css).toMatch(/\.sale-receipt__meta \{[^}]*flex-wrap: wrap;[^}]*gap: 0 0\.5rem;/);
  });

  // The browser measures it in tests/e2e/sale-fiscal-qr.spec.ts.
  it('printed in a browser, the receipt fills the sheet: it brings the stylesheet that takes the page margin away', () => {
    expect(source).toMatch(/import '(\.\.\/)+base\/frontend\/lib\/print-no-page-margin\.css';/);
  });

  it('a ticket whose fiscal document waits says so under its number (never posing as issued)', async () => {
    const s = await paper({ sale: saleOut({ invoice_status: 'pending', invoice_number: '', invoice_type: '' }), settings: SETTINGS });
    expect(s.text('sale-receipt-pending')).toBe('Documento fiscal pendiente');
    const issued = await paper({ sale: saleOut({ invoice_status: 'issued', invoice_number: 'TICKET-2026-000001' }), settings: SETTINGS });
    expect(issued.find('sale-receipt-pending').exists()).toBe(false);
  });

  it('a VAT row per fiscal key: an exempt key names its cause and never merges with a 0 % one', async () => {
    const s = await paper({
      sale: saleOut({
        breakdown: [
          { ...SUBJECT_VAT, rate_pct: '10.00', label: 'vat', base: 273, tax: 27 },
          { ...SUBJECT_VAT, rate_pct: '0.00', label: 'vat', base: 500, tax: 0 },
          { ...SUBJECT_VAT, qualification: 'exempt', exempt_reason: 'E1', rate_pct: '0.00', label: 'vat', base: 4000, tax: 0 },
        ],
      }),
      settings: SETTINGS,
    });
    expect(s.all('sale-receipt-total-row').slice(1, 4)).toEqual(['IVA 10 % 0,27 €', 'IVA 0 % 0,00 €', 'Exento (E1) 0,00 €']);
  });

  it('says the sale’s number with its date and time, and the customer when there is one', async () => {
    const s = await paper({ sale: saleOut({ customer_name: 'Lucía Pérez' }), settings: SETTINGS });
    expect(s.text('sale-receipt-number')).toBe('Tique: 20261014-0007');
    expect(s.text('sale-receipt-datetime')).toBe(plain(formatDateTime('2026-10-14T10:05:00Z', 'es')));
    expect(s.text('sale-receipt-customer')).toBe('Cliente: Lucía Pérez');
    const anonymous = await paper({ sale: saleOut(), settings: SETTINGS });
    expect(anonymous.find('sale-receipt-customer').exists()).toBe(false);
  });

  it('lists every line: name, «qty × unit price», its note, a gift «(On the house)», and its amount', async () => {
    const s = await paper({ sale: saleOut(), settings: SETTINGS });
    expect(s.all('sale-receipt-line')).toEqual([
      'Café con leche 2 × 1,50 € sin azúcar 3,00 €',
      'Tarta (Invitación) 1 × 4,50 € 0,00 €',
      // Sold by the kilo: its quantity in kilos and the price of one (hub#3632).
      'Queso 0,532 kg × 18,00 € / kg 9,50 €',
    ]);
    expect(s.all('sale-receipt-head')).toEqual(['Concepto Importe']);
  });

  it('a line a voucher paid says «Already paid · <voucher>» at 0,00 € (SALE-F27)', async () => {
    const sale = saleOut();
    const cut = { ...sale.lines[0], id: 'l9', name: 'Corte', quantity: '1.000', unit_price: 2500, notes: '', line_total: 0, paid_by_voucher: true, voucher_name: 'Bono 5 cortes' };
    const s = await paper({ sale: { ...sale, lines: [cut] }, settings: SETTINGS });
    expect(s.all('sale-receipt-line')).toEqual(['Corte 1 × 25,00 € Ya pagado · Bono 5 cortes 0,00 €']);
  });

  it('prints a menu with each of its dishes on a line of its own under it (SALE-F12)', async () => {
    const sale = saleOut();
    const dish = (product_name: string, quantity = 1) => ({ product_id: product_name, product_name, quantity });
    const menu = {
      ...sale.lines[0],
      id: 'm1',
      product_id: null,
      name: 'Menú del día',
      quantity: '2.000',
      unit_price: 1350,
      notes: '',
      line_total: 2700,
      combo_id: 'c1',
      combo_name: 'Menú del día',
      components: [dish('Lentejas'), dish('Café', 2)],
    };
    const s = await paper({ sale: { ...sale, lines: [menu] }, settings: SETTINGS });
    expect(s.all('sale-receipt-line')).toEqual(['Menú del día 2 × 13,50 € Lentejas 2× Café 27,00 €']);
    expect(s.all('sale-receipt-dish')).toEqual(['Lentejas', '2× Café']);
  });

  it('names the options of a dish of a menu with the dish (SALE-F42)', async () => {
    const sale = saleOut();
    const steak = { product_id: 'p-steak', product_name: 'Entrecot', quantity: 1, modifiers: ['Poco hecho', 'Queso'] };
    const lentils = { product_id: 'p-lentils', product_name: 'Lentejas', quantity: 1, modifiers: [] };
    const menu = { ...sale.lines[0], id: 'm1', product_id: null, name: 'Menú del día', combo_id: 'c1', combo_name: 'Menú del día', components: [lentils, steak] };
    const s = await paper({ sale: { ...sale, lines: [menu] }, settings: SETTINGS });
    expect(s.all('sale-receipt-dish')).toEqual(['Lentejas', 'Entrecot (Poco hecho, Queso)']);
  });

  it('a menu split per dish prints its name once as a head and each dish at its own VAT under it (SALE-F12)', async () => {
    const sale = saleOut();
    const part = (id: string, name: string, line_total: number) => ({
      ...sale.lines[0],
      id,
      order_line_id: 'ol1',
      product_id: `p-${name}`,
      name,
      quantity: '1.000',
      unit_price: line_total,
      notes: '',
      line_total,
      combo_id: 'c1',
      combo_name: 'Bocadillo y caña',
      components: [{ product_id: `p-${name}`, product_name: name, quantity: 1 }],
    });
    const s = await paper({ sale: { ...sale, lines: [part('d1', 'Bocadillo', 415), part('d2', 'Caña', 185)] }, settings: SETTINGS });
    expect(s.all('sale-receipt-menu-head')).toEqual(['Bocadillo y caña']);
    // Its price is its share of the menu's, not one of the carte: it says the units taken, as a menu's dishes do.
    expect(s.all('sale-receipt-line')).toEqual(['Bocadillo 4,15 €', 'Caña 1,85 €']);
    expect(s.all('sale-receipt-dish')).toEqual([]);
    const teas = { ...part('d3', 'Té verde', 1185), quantity: '2.000', price_quantity: '2.000' };
    const twice = await paper({ sale: { ...sale, lines: [teas, part('d4', 'Taza', 814)] }, settings: SETTINGS });
    expect(twice.all('sale-receipt-line')).toEqual(['2× Té verde 11,85 €', 'Taza 8,14 €']);
  });

  it('prints the options of a dish under it and an option of another tax as its own line under the dish (SALE-F11)', async () => {
    const sale = saleOut();
    const burger = { ...sale.lines[0], id: 'b1', name: 'Hamburguesa', quantity: '2.000', unit_price: 900, notes: '', line_total: 1800, modifiers: ['Queso', 'Poco hecha'] };
    const soda = { ...sale.lines[0], id: 'b2', name: 'Refresco', quantity: '2.000', unit_price: 200, notes: '', line_total: 400, parent_line_id: 'b1' };
    const s = await paper({ sale: { ...sale, lines: [burger, soda] }, settings: SETTINGS });
    expect(s.all('sale-receipt-line')).toEqual(['Hamburguesa 2 × 9,00 € Queso, Poco hecha 18,00 €', '+ Refresco 2 × 2,00 € 4,00 €']);
  });

  it('a sale without lines says so', async () => {
    const s = await paper({ sale: saleOut({ lines: [] }), settings: SETTINGS });
    expect(s.text('sale-receipt-no-lines')).toBe('— Sin líneas —');
  });

  it('adds up: Subtotal, a VAT row per rate, TOTAL, how it was paid and the change', async () => {
    const s = await paper({
      sale: saleOut({
        breakdown: [
          { ...SUBJECT_VAT, rate_pct: '10.00', label: 'vat', base: 1136, tax: 114 },
          { ...SUBJECT_VAT, tax_type: 'surcharge', rate_pct: '1.40', label: 'surcharge', base: 1136, tax: 12 },
        ],
      }),
      settings: SETTINGS,
    });
    expect(s.all('sale-receipt-total-row')).toEqual([
      'Subtotal 11,24 €',
      'IVA 10 % 1,14 €',
      'RE 1,4 % 0,12 €',
      'TOTAL 12,50 €',
      'Efectivo 20,00 €',
      'Cambio 7,50 €',
    ]);
  });

  it('a card payment shows what it charged and no change; several tenders, one row each', async () => {
    const s = await paper({
      sale: saleOut({
        tendered_total: 1250,
        change_total: 0,
        payments: [
          { id: 'p1', position: 1, method_id: 'm2', method_name: 'Tarjeta', method_type: 'card', amount: 1000, tendered: 1000, change: 0, reference: '', extra: 0, extra_label: '' },
          { id: 'p2', position: 2, method_id: 'm3', method_name: 'Bizum', method_type: 'other', amount: 250, tendered: 250, change: 0, reference: '', extra: 0, extra_label: '' },
        ],
      }),
      settings: SETTINGS,
    });
    expect(s.all('sale-receipt-total-row').slice(-2)).toEqual(['Tarjeta 10,00 €', 'Bizum 2,50 €']);
  });

  it('a tip charged with the sale is said under what was tendered and before the change, never in its totals', async () => {
    const leg = { position: 1, method_id: 'm1', method_name: 'Efectivo', method_type: 'cash' as const, reference: '' };
    const s = await paper({
      sale: saleOut({
        tendered_total: 2000,
        change_total: 0,
        payments: [{ ...leg, id: 'p1', amount: 1250, tendered: 2000, change: 0, extra: 750, extra_label: 'Propina' }],
      }),
      duplicate: true,
    });
    expect(s.all('sale-receipt-total-row').slice(-4)).toEqual(['TOTAL 12,50 €', 'Efectivo 20,00 €', 'Propina 7,50 €', 'Cambio 0,00 €']);
    // Several tenders with a tip: one line, their sum.
    const split = await paper({
      sale: saleOut({
        tendered_total: 1700,
        change_total: 100,
        payments: [
          { ...leg, id: 'p1', amount: 1000, tendered: 1300, change: 100, extra: 200, extra_label: 'Propina' },
          { ...leg, id: 'p2', position: 2, method_id: 'm2', method_name: 'Tarjeta', method_type: 'card', amount: 250, tendered: 400, change: 0, extra: 150, extra_label: 'Propina' },
        ],
      }),
    });
    expect(split.all('sale-receipt-total-row').slice(-4)).toEqual(['Efectivo 13,00 €', 'Tarjeta 4,00 €', 'Propina 3,50 €', 'Cambio 1,00 €']);
  });

  it('a tax it has no short name for keeps the one the rule gave it', async () => {
    const s = await paper({ sale: saleOut({ breakdown: [{ ...SUBJECT_VAT, rate_pct: '7.00', label: 'Tasa turística', base: 100, tax: 7 }] }), settings: SETTINGS });
    expect(s.all('sale-receipt-total-row')[1]).toBe('Tasa turística 7 % 0,07 €');
  });

  it('ends with the discount already applied and the receipt footer', async () => {
    const s = await paper({ sale: saleOut({ discount_amount: 200 }), settings: SETTINGS });
    expect(s.all('sale-receipt-footer')).toEqual(['Descuento de 2,00 €, ya aplicado en los importes de arriba.', '¡Gracias por su visita!']);
    const bare = await paper({ sale: saleOut(), settings: { receipt_footer: '' } });
    expect(bare.find('sale-receipt-footer').exists()).toBe(false);
  });

  it('a reprint says «DUPLICATE» on top; the original does not', async () => {
    const copy = await paper({ sale: saleOut(), settings: SETTINGS, duplicate: true });
    expect(copy.text('sale-receipt-duplicate')).toBe('DUPLICADO');
    const original = await paper({ sale: saleOut(), settings: SETTINGS });
    expect(original.find('sale-receipt-duplicate').exists()).toBe(false);
  });

  it('carries no OutfitKit', () => {
    expect(source).not.toMatch(/<ok[-]/);
  });

  describe('the fiscal QR (VERIFACTU-F19)', () => {
    const RECORD = {
      qr_svg: 'data:image/svg+xml;base64,PHN2Zy8+',
      qr_url: 'https://prewww2.aeat.es/wlpl/TIKE-CONT/ValidarQR?nif=B12345674&numserie=TICKET-2026-000031',
      csv: '',
    };

    it('with VeriFactu’s record: «QR tributario:» over it, «VERI*FACTU» under it and how to check the ticket, before the footer', async () => {
      const s = await paper({ sale: saleOut({ discount_amount: 0 }), settings: SETTINGS, record: RECORD });
      const qr = s.find('sale-receipt-qr');
      expect(words(qr.element)).toBe('QR tributario: VERI*FACTU Escanéalo para cotejar este tique en la AEAT');
      // Drawn by PaperQrImage, whose test in @erplora/ui measures it against the AEAT's 30 to 40 mm.
      expect(qr.findComponent(PaperQrImage).props()).toEqual({ src: RECORD.qr_svg, alt: 'Código QR de VeriFactu' });
      const footer = s.find('sale-receipt-footer').element;
      expect(qr.element.compareDocumentPosition(footer) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      const totals = s.all('sale-receipt-total-row');
      expect(totals.length).toBeGreaterThan(0);
    });

    it('an invoice says so, and once the AEAT answered its CSV takes the place of the hint', async () => {
      const invoice = await paper({ sale: saleOut({ document_type: 'invoice', invoice_number: 'FACT-2026-000012' }), record: RECORD });
      expect(invoice.text('sale-receipt-qr-hint')).toBe('Escanéalo para cotejar esta factura en la AEAT');
      const accepted = await paper({ sale: saleOut(), record: { ...RECORD, csv: 'A-YDSW8NLFLANWPM' } });
      expect(accepted.text('sale-receipt-qr-hint')).toBe('CSV: A-YDSW8NLFLANWPM');
    });

    it('no record, no QR', async () => {
      const s = await paper({ sale: saleOut(), settings: SETTINGS });
      expect(s.find('sale-receipt-qr').exists()).toBe(false);
      const none = await paper({ sale: saleOut(), settings: SETTINGS, record: null });
      expect(none.find('sale-receipt-qr').exists()).toBe(false);
    });

    it('speaks English', async () => {
      const s = await paper({ sale: saleOut(), record: RECORD }, 'en');
      expect(words(s.find('sale-receipt-qr').element)).toBe('Tax QR: VERI*FACTU Scan it to check this receipt at the AEAT');
      expect(s.find('sale-receipt-qr').find('img').attributes('alt')).toBe('VeriFactu QR code');
    });
  });

  describe('the QR to ask for the full invoice (INVOICE-F04)', () => {
    const CLAIM = {
      code: '20261014-0007-K7Q2M9XD3FPA',
      url: 'https://bar-pepe.erplora.com/p/bar-pepe/invoice/20261014-0007-K7Q2M9XD3FPA',
      image: 'data:image/png;base64,iVBORw0KGgo=',
    };
    const RECORD = { qr_svg: 'data:image/svg+xml;base64,PHN2Zy8+', qr_url: 'https://prewww2.aeat.es/x', csv: '' };

    it('a second QR after the fiscal one: what it is for over it and the code under it, before the footer', async () => {
      const s = await paper({ sale: saleOut({ discount_amount: 0 }), settings: SETTINGS, record: RECORD, claim: CLAIM });
      const claim = s.find('sale-receipt-claim');
      expect(words(claim.element)).toBe(`Escanea para pedir tu factura completa ${CLAIM.code}`);
      expect(s.text('sale-receipt-claim-hint')).toBe(CLAIM.code);
      expect(claim.findComponent(PaperQrImage).props()).toEqual({ src: CLAIM.image, alt: 'Código QR para pedir la factura completa' });
      const fiscal = s.find('sale-receipt-qr').element;
      expect(fiscal.compareDocumentPosition(claim.element) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      const footer = s.find('sale-receipt-footer').element;
      expect(claim.element.compareDocumentPosition(footer) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    it('a QR that could not be drawn leaves the address to type under it, never a blank square', async () => {
      const s = await paper({ sale: saleOut(), claim: { ...CLAIM, image: '' } });
      expect(s.find('sale-receipt-claim').find('img').exists()).toBe(false);
      expect(s.text('sale-receipt-claim-hint')).toBe(CLAIM.url);
    });

    it('without a code, no second QR; without VeriFactu, the code still prints', async () => {
      const none = await paper({ sale: saleOut(), settings: SETTINGS, record: RECORD });
      expect(none.find('sale-receipt-claim').exists()).toBe(false);
      const alone = await paper({ sale: saleOut(), claim: CLAIM });
      expect(alone.find('sale-receipt-qr').exists()).toBe(false);
      expect(alone.text('sale-receipt-claim-hint')).toBe(CLAIM.code);
    });

    it('speaks English', async () => {
      const s = await paper({ sale: saleOut(), claim: CLAIM }, 'en');
      expect(words(s.find('sale-receipt-claim').element)).toBe(`Scan to ask for your full invoice ${CLAIM.code}`);
      expect(s.find('sale-receipt-claim').find('img').attributes('alt')).toBe('QR code to ask for the full invoice');
    });
  });

  it('speaks English', async () => {
    const s = await paper({ sale: saleOut({ customer_name: 'Lucía' }), settings: SETTINGS, duplicate: true }, 'en');
    expect(s.text('sale-receipt-number')).toBe('Receipt: 20261014-0007');
    expect(s.text('sale-receipt-duplicate')).toBe('DUPLICATE');
    expect(s.all('sale-receipt-line')[1]).toBe('Tarta (On the house) 1 × €4.50 €0.00');
    expect(s.all('sale-receipt-total-row')).toEqual(['Subtotal €11.24', 'VAT 10% €1.14', 'TOTAL €12.50', 'Efectivo €20.00', 'Change €7.50']);
  });
});
