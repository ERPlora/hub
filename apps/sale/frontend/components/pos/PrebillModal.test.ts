// «Bill», the pre-bill (SALE-F21): the check as the paper taken to the table — the business as the server
// names it (`sale.letterhead.get`: name, lines, tax ID; hub#458), title, date,
// customer, lines with their notes and comps, the discount, the VAT breakdown and the total the server
// works out —, «Bill — this is not an invoice…», and the print and close buttons. No number, no QR.
// «Print» asks the printing queue first (PRINTING-F09): queued, a toast names the printer; else the
// browser prints the screen's paper, and the check notes its bill as asked for (TABLE-F34).
import { toastError, toastSuccess } from '@erplora/ui/shell';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { h, ref } from 'vue';

import type { BusinessOut } from '../../../../../frontend/generated/operation-types/base';
import { business, click, errorFrame, JAPANESE, mountSale, settle } from '../../__tests__/mount-sale';
import { PrintRefused } from '../../../../../base/frontend/lib/print-paper';
import { printPaper } from '../../../../../base/frontend/lib/print';
import { plain } from '../../lib/format';
import { line, order, preview } from './__tests__/fixtures';
import PrebillModal from './PrebillModal.vue';
import source from './PrebillModal.vue?raw';

vi.mock('../../../../../base/frontend/lib/print', () => ({ printPaper: vi.fn() }));

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-10-14T19:30:00Z'));
});
afterEach(() => {
  vi.useRealTimers();
  vi.mocked(printPaper).mockReset();
});

const CHECK = order({
  label: 'Table 4',
  discount_percent: '10.00',
  lines: [
    line({ id: 'l1', name: 'Steak', quantity: '2.000', unit_price: 1500, line_total: 3000, notes: 'Rare' }),
    line({ id: 'l2', name: 'Wine', is_gift: true, line_total: 0 }),
  ],
});
const VALUED = preview({
  subtotal: 2455,
  tax_total: 245,
  discount_amount: 300,
  ticket_discount_amount: 300,
  total: 2700,
  breakdown: [{ tax_type: 'vat', regime: '01', qualification: 'subject', exempt_reason: '', rate_pct: '10.00', label: 'vat', base: 2455, tax: 245 }],
});

const NO_PRINTER = { error: { code: 'sale.no_printer', message: 'No receipt printer takes this bill.' } };
const NOTED = { order_id: 'o1', bill_printed_at: '2026-10-14T19:30:00Z' };
/** What the till asked to note: the bill the device printed. */
const notes = (m: { sent: () => { path: string; body: unknown }[] }) =>
  m.sent().filter((call) => call.path === '/api/sale/orders/note_bill').map((call) => call.body);

const BUSINESS = { sale_id: null, name: 'Casa Pepe S.L.', tax_id: 'B12345674', lines: ['Calle Mayor 1', 'Tel. 600 000 000'] };

async function setup(props: Record<string, unknown> = {}, locale: 'en' | 'es' = 'en', letterhead: unknown = BUSINESS, money?: BusinessOut | null) {
  const open = ref(true);
  const m = await mountSale(
    {
      setup: () => () =>
        h(PrebillModal, { open: open.value, 'onUpdate:open': (v: boolean) => (open.value = v), order: CHECK, customerName: null, ...props }),
    },
    { locale, business: money },
  );
  await settle();
  await m.live();
  if (letterhead) await m.result('sale.letterhead.get', letterhead);
  return { ...m, open };
}

/** What the bill shows: its loading state, its paper and whether the printer is grey. */
const shown = (m: Awaited<ReturnType<typeof setup>>) => ({
  loading: m.find('pos-prebill-loading').exists(),
  paper: m.find('pos-prebill-paper').exists(),
  printGrey: (m.find('pos-prebill-print').element as HTMLElement & { disabled?: boolean }).disabled,
});
const WAITING = { loading: true, paper: false, printGrey: true };

describe('PrebillModal', () => {
  it('values the whole check on the server', async () => {
    const m = await setup();
    expect(m.params('sale.checkout.preview')).toEqual([{ order_id: 'o1' }]);
    expect(m.find('pos-prebill-loading').exists()).toBe(true);
  });

  it('names a comp as the printed bill and the receipt do: «(On the house)»', async () => {
    const m = await setup();
    await m.result('sale.checkout.preview', VALUED);
    expect(plain(m.find('pos-prebill-paper').findAll('.pos-bill__line')[1].text())).toContain('Wine (On the house)');
  });

  it('paints the paper: business, «Bill», title, date, lines with notes and comps, discount, VAT and total', async () => {
    const m = await setup({ customerName: 'Lucía' }, 'es');
    await m.result('sale.checkout.preview', VALUED);
    const paper = m.find('pos-prebill-paper');
    expect(m.find('pos-prebill-title').text()).toBe('Cuenta');
    expect(paper.find('.pos-bill__business').text()).toBe('Casa Pepe S.L.');
    expect(m.wrapper.findAll('[data-testid="pos-prebill-address"]').map((el) => el.text())).toEqual(['Calle Mayor 1', 'Tel. 600 000 000']);
    expect(m.find('pos-prebill-tax-id').text()).toBe('NIF: B12345674');
    expect(paper.find('.pos-bill__label').text()).toBe('Table 4');
    expect(paper.find('.pos-bill__date').text()).toBe('14 oct 2026, 21:30');
    expect(paper.find('.pos-bill__customer').text()).toBe('Cliente: Lucía');
    const rows = paper.findAll('.pos-bill__line').map((row) => row.findAll(':scope > span').map((part) => plain(part.text())).join(' '));
    expect(rows).toEqual(['Steak 2 × 15,00 € 30,00 € Rare', 'Wine (Invitación) 1 × 1,50 € 0,00 €']);
    expect(plain(paper.find('.pos-bill__discount').text())).toContain('−3,00 €');
    const tax = paper.find('.pos-bill__tax');
    expect([tax.find('dt'), ...tax.findAll('dd span')].map((part) => plain(part.text()))).toEqual(['IVA 10 %', '24,55 €', '2,45 €']);
    expect(plain(paper.find('.pos-bill__total').text())).toContain('27,00 €');
    expect(paper.find('.pos-bill__notice').text()).toBe('Cuenta — no es una factura. El tique fiscal se entrega al cobrar.');
  });

  // hub#3632: a line sold by weight says what its price is for: «0,532 kg × 32,00 € / kg».
  it('a line sold by weight says what its price is for', async () => {
    const prawns = line({ id: 'l4', name: 'Gambas', quantity: '0.532', unit: 'kg', price_quantity: '1.000', pricing_unit: 'kg', unit_price: 3200, line_total: 1702 });
    const m = await setup({ order: order({ lines: [prawns] }) }, 'es');
    await m.result('sale.checkout.preview', VALUED);
    const row = m.find('pos-prebill-paper').find('.pos-bill__line');
    expect(row.findAll(':scope > span').map((part) => plain(part.text()))).toContain('0,532 kg × 32,00 € / kg');
  });

  it('names the dishes of a menu under it, as the ticket will (SALE-F12)', async () => {
    const dish = (product_name: string) => ({ option_id: product_name, group_name: 'Mains', product_id: product_name, product_name, category_id: null, is_service: false, quantity: 1, price_delta: 0, tax_category_key: null, amount: null, modifiers: [], allergens: [], allergy_in_dish: [] });
    const combo = { combo_id: 'm1', kitchen_name: 'MENU', supply_kind: 'service' as const, split: false, components: [dish('Lentils'), dish('Hake')] };
    const menu = line({ id: 'l3', name: 'Menu of the day', product_id: null, unit_price: 1350, line_total: 1350, combo });
    const m = await setup({ order: { ...CHECK, lines: [menu] } }, 'es');
    await m.result('sale.checkout.preview', VALUED);
    expect(m.find('pos-prebill-paper').find('.pos-bill__options').text()).toBe('Lentils, Hake');
  });

  it('a line with a discount of its own says it under it, as the till’s row does (SALE-F14)', async () => {
    const coffee = line({ id: 'l3', name: 'Coffee box', quantity: '2.000', unit_price: 1000, discount_percent: '20.00', line_total: 1600 });
    const m = await setup({ order: { ...CHECK, lines: [coffee, CHECK.lines[1]] } }, 'es');
    await m.result('sale.checkout.preview', VALUED);
    const said = m.wrapper.findAll('[data-testid="pos-bill-line-discount"]').map((el) => plain(el.text()));
    expect(said).toEqual(['Descuento −20 %']);
  });

  it('names the options of a dish under it, as the ticket will (SALE-F11)', async () => {
    const pick = (name: string) => ({ option_id: name, group_id: 'g1', group_name: 'Extras', name, kitchen_name: name, price_delta: 100, tax_category_key: null, own_line: false });
    const burger = line({ id: 'l3', name: 'Burger', unit_price: 900, line_total: 900, modifiers: [pick('Cheese'), pick('Rare')] });
    const m = await setup({ order: { ...CHECK, lines: [burger] } }, 'es');
    await m.result('sale.checkout.preview', VALUED);
    expect(m.find('pos-prebill-paper').find('.pos-bill__options').text()).toBe('Cheese, Rare');
  });

  it('names each tax by its kind in the reader’s language; a named component keeps its own name', async () => {
    const m = await setup();
    await m.result(
      'sale.checkout.preview',
      preview({
        breakdown: [
          { tax_type: 'vat', regime: '01', qualification: 'subject', exempt_reason: '', rate_pct: '21.00', label: 'vat', base: 100, tax: 21 },
          { tax_type: 'surcharge', regime: '01', qualification: 'subject', exempt_reason: '', rate_pct: '5.20', label: 'surcharge', base: 100, tax: 5 },
          { tax_type: 'vat', regime: '01', qualification: 'subject', exempt_reason: '', rate_pct: '1.00', label: 'Tasa turística', base: 100, tax: 1 },
        ],
      }),
    );
    expect(m.find('pos-prebill-paper').findAll('.pos-bill__tax dt').map((dt) => plain(dt.text()))).toEqual([
      'VAT 21%',
      'Surcharge 5.2%',
      'Tasa turística 1%',
    ]);
  });

  it('a row per fiscal key: an exempt one names its cause, as the ticket will', async () => {
    const m = await setup();
    await m.result(
      'sale.checkout.preview',
      preview({
        breakdown: [
          { tax_type: 'vat', regime: '01', qualification: 'subject', exempt_reason: '', rate_pct: '10.00', label: 'vat', base: 273, tax: 27 },
          { tax_type: 'vat', regime: '01', qualification: 'exempt', exempt_reason: 'E1', rate_pct: '0.00', label: 'vat', base: 4000, tax: 0 },
        ],
      }),
    );
    expect(m.find('pos-prebill-paper').findAll('.pos-bill__tax dt').map((dt) => plain(dt.text()))).toEqual([
      'VAT 10%',
      'Exempt (E1)',
    ]);
  });

  it('asks today’s business, of no sale, and prints no tax ID line while it has none', async () => {
    const m = await setup({}, 'en', { sale_id: null, name: 'Bar Ana', tax_id: '', lines: [] });
    expect(m.params('sale.letterhead.get')).toEqual([{}]);
    await m.result('sale.checkout.preview', VALUED);
    expect(m.find('pos-prebill-paper').find('.pos-bill__business').text()).toBe('Bar Ana');
    expect(m.find('pos-prebill-tax-id').exists()).toBe(false);
  });

  it('waits for the business: no paper to print without it, and a failed read says so with «Retry»', async () => {
    const m = await setup({}, 'en', null);
    await m.result('sale.checkout.preview', VALUED);
    expect(shown(m)).toEqual(WAITING);
    m.net.lastStream().push(errorFrame(m.subId('sale.letterhead.get'), 'internal_error'));
    await settle();
    expect(m.find('pos-prebill-error').exists()).toBe(true);
    expect(m.find('pos-prebill-paper').exists()).toBe(false);
  });

  // hub#936: the paper is the business's money; before it answers, 2,700 yen would be printed «27.00».
  it('waits for the business’s money: no paper to print without it, and then the yen', async () => {
    const m = await setup({}, 'en', BUSINESS, null);
    await m.result('sale.checkout.preview', VALUED);
    expect(shown(m)).toEqual(WAITING);
    await m.result('base.business.get', business(JAPANESE));
    expect(shown(m)).toEqual({ loading: false, paper: true, printGrey: false });
    expect(plain(m.find('pos-prebill-paper').find('.pos-bill__total').text())).toContain('¥2,700');
  });

  it('a business’s money that cannot be read says so with «Retry», never a paper', async () => {
    const m = await setup({}, 'en', BUSINESS, null);
    await m.result('sale.checkout.preview', VALUED);
    m.net.lastStream().push(errorFrame(m.subId('base.business.get'), 'internal_error'));
    await settle();
    expect(m.find('pos-prebill-error').exists()).toBe(true);
    expect(shown(m)).toEqual({ loading: false, paper: false, printGrey: true });
  });

  it('asks the printing queue first: queued, a toast names the printer and the screen prints nothing', async () => {
    const m = await setup();
    await m.result('sale.checkout.preview', VALUED);
    m.answer(200, { queued: true, job_id: 'j1', printer: 'Till' });
    await click(m.find('pos-prebill-print').element);
    await settle();
    expect(m.sent().filter((call) => call.path === '/api/sale/orders/print_bill').map((call) => call.body)).toEqual([
      { order_id: CHECK.id },
    ]);
    expect(toastSuccess).toHaveBeenCalledWith('Sent to Till.');
    expect(printPaper).not.toHaveBeenCalled();
    expect(notes(m)).toEqual([]);
  });

  it('no receipt printer takes it: the device prints the paper and then the check notes its bill (TABLE-F34)', async () => {
    const m = await setup();
    await m.result('sale.checkout.preview', VALUED);
    m.answerBy({ '/api/sale/orders/print_bill': [409, NO_PRINTER], '/api/sale/orders/note_bill': [200, NOTED] });
    await click(m.find('pos-prebill-print').element);
    await settle();
    expect(printPaper).toHaveBeenCalledExactlyOnceWith(m.find('pos-prebill-paper').element, { title: 'Bill' });
    expect(notes(m)).toEqual([{ order_id: CHECK.id }]);
    expect(toastError).not.toHaveBeenCalled();
  });

  it('printed in a browser, the bill fills the sheet: it brings the stylesheet that takes the page margin away', () => {
    expect(source).toMatch(/import '(\.\.\/)+base\/frontend\/lib\/print-no-page-margin\.css';/);
  });

  it('a paper the device did not print notes nothing; a note that does not arrive says nothing', async () => {
    const m = await setup();
    await m.result('sale.checkout.preview', VALUED);
    m.answerBy({ '/api/sale/orders/print_bill': [409, NO_PRINTER] });
    vi.mocked(printPaper).mockRejectedValueOnce(new Error('blocked'));
    await click(m.find('pos-prebill-print').element);
    await settle();
    expect(notes(m)).toEqual([]);
    expect(toastError).toHaveBeenCalledExactlyOnceWith('Bill could not be printed');
    await click(m.find('pos-prebill-print').element);
    await settle();
    expect(notes(m)).toEqual([{ order_id: CHECK.id }]);
    expect(toastError).toHaveBeenCalledOnce();
  });

  it('prints the paper; a failure says the bill could not be printed', async () => {
    const m = await setup();
    await m.result('sale.checkout.preview', VALUED);
    expect(m.find('pos-prebill-print').attributes('aria-label')).toBe('Print');
    await click(m.find('pos-prebill-print').element);
    await settle();
    expect(printPaper).toHaveBeenCalledExactlyOnceWith(m.find('pos-prebill-paper').element, { title: 'Bill' });
    vi.mocked(printPaper).mockImplementationOnce(() => {
      throw new Error('blocked');
    });
    await click(m.find('pos-prebill-print').element);
    await settle();
    expect(toastError).toHaveBeenCalledExactlyOnceWith('Bill could not be printed');
  });

  it('in the installed app, a print the app refuses says why (hub#455)', async () => {
    const m = await setup();
    await m.result('sale.checkout.preview', VALUED);
    vi.mocked(printPaper).mockRejectedValueOnce(new PrintRefused('outdated', 'Command print_document not found'));
    await click(m.find('pos-prebill-print').element);
    await settle();
    expect(toastError).toHaveBeenCalledExactlyOnceWith(
      'Bill could not be printed: this version of the ERPlora app cannot print; update it',
    );
  });

  it('a second press while the app prints waits for it (hub#455)', async () => {
    const m = await setup();
    await m.result('sale.checkout.preview', VALUED);
    let done = (): void => {};
    vi.mocked(printPaper).mockReturnValueOnce(new Promise<void>((resolve) => (done = resolve)));
    await click(m.find('pos-prebill-print').element);
    await settle();
    await click(m.find('pos-prebill-print').element);
    await settle();
    expect(printPaper).toHaveBeenCalledOnce();
    done();
    await settle();
    await click(m.find('pos-prebill-print').element);
    await settle();
    expect(printPaper).toHaveBeenCalledTimes(2);
  });

  it('cannot be valued: says so with «Retry»; the close button closes it', async () => {
    const m = await setup();
    m.net.lastStream().push(errorFrame(m.subId('sale.checkout.preview'), 'sale.order_changed'));
    await m.reopen();
    expect(m.find('pos-prebill-error').text()).toContain('The bill could not be worked out.');
    await click(m.find('pos-prebill-close').element);
    expect(m.open.value).toBe(false);
  });
});
