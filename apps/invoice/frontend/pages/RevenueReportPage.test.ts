// Invoicing → Revenue (INVOICE-F45): the report the Home's panel leads to. The period on the business's calendar (this
// month by default), the days counted, four figures in the row in colour, the last twelve months with the period's own
// highlighted, the taxable base by rate and the best customers, all without tax; «Download in Excel» saves the period's
// documents as the invoice list's export writes them.
import { BarChart, BarList, StatCard } from '@erplora/ui/components';
import { AppPage, toastError } from '@erplora/ui/shell';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { browserDownloads, outOfTheApp } from '../../../../base/frontend/__tests__/app-download';
import { business, errorFrame, flush, mountInvoice } from '../__tests__/mount-invoice';
import { breakdownOf, revenueOf } from '../__tests__/revenue';
import { plain } from '../lib/format';
import RevenueReportPage from './RevenueReportPage.vue';

const SUMMARY = 'invoice.invoice.revenue';
const BREAKDOWN = 'invoice.invoice.revenue_breakdown';
const EXCEL = { filename: 'facturas.xlsx', content_type: 'application/vnd.ms-excel', invoices: 43, content_base64: btoa('xlsx') };

afterEach(() => {
  outOfTheApp();
  vi.restoreAllMocks();
});

async function setup(locale: 'en' | 'es' = 'es', path = '/invoice/revenue') {
  const m = await mountInvoice(RevenueReportPage, { path, locale });
  const call = await m.live();
  await m.result('base.business.get', business());
  const show = async () => {
    await m.result(SUMMARY, revenueOf());
    await m.result(BREAKDOWN, breakdownOf());
  };
  const cards = () =>
    m.wrapper.findAllComponents(StatCard).map((card) => [card.props('label'), plain(card.props('value') ?? ''), plain(card.props('note') ?? '')]);
  return { ...m, call, show, cards };
}

describe('RevenueReportPage', () => {
  it('reads this month’s revenue and its breakdown, under its own title with the app’s tabs', async () => {
    const s = await setup();
    expect([s.params(SUMMARY), s.params(BREAKDOWN)]).toEqual([[{ period: 'this_month' }], [{ period: 'this_month' }]]);
    expect(s.wrapper.findComponent(AppPage).props('title')).toBe('Informe de ingresos');
    expect(s.wrapper.findAllComponents(StatCard).every((card) => card.props('loading'))).toBe(true);
  });

  it('reads another period when the person chooses it', async () => {
    const s = await setup();
    s.wrapper.get('[data-testid="invoice-revenue-periods"]').element.dispatchEvent(new CustomEvent('ionChange', { detail: { value: 'last_month' } }));
    await flush();
    expect(s.params(SUMMARY)).toContainEqual({ period: 'last_month' });
    expect(s.params(BREAKDOWN)).toContainEqual({ period: 'last_month' });
  });

  it('keeps the period chosen in the address, reads the one a link says, and this month leaves the address clean', async () => {
    const s = await setup('es', '/invoice/revenue?period=this_quarter');
    expect([s.params(SUMMARY), s.params(BREAKDOWN)]).toEqual([[{ period: 'this_quarter' }], [{ period: 'this_quarter' }]]);
    const pick = async (value: string) => {
      s.wrapper.get('[data-testid="invoice-revenue-periods"]').element.dispatchEvent(new CustomEvent('ionChange', { detail: { value } }));
      await flush();
    };
    await pick('this_year');
    expect(s.router.currentRoute.value.fullPath).toBe('/invoice/revenue?period=this_year');
    await pick('this_month');
    expect(s.router.currentRoute.value.fullPath).toBe('/invoice/revenue');
  });

  it('says the days counted and the four figures, in colour', async () => {
    const s = await setup();
    await s.show();
    expect(plain(s.wrapper.get('[data-testid="invoice-revenue-range"]').text())).toMatch(/^1\s?[–-]\s?18 de diciembre de 2026$/);
    expect(s.cards()).toEqual([
      ['Ingresos', '2.885,90 €', 'Sin IVA'],
      ['IVA repercutido', '244,54 €', 'Total con IVA 3.130,44 €'],
      ['Pendiente de cobro', '1.210,00 €', '3 facturas, con IVA'],
      ['Documentos emitidos', '43', 'Tique medio 67,11 €'],
    ]);
    const [revenue] = s.wrapper.findAllComponents(StatCard);
    expect(plain(revenue.props('trend')?.label ?? '')).toBe('12 % frente a noviembre');
    expect(s.wrapper.findAllComponents(StatCard).map((card) => [card.props('variant'), card.props('tone')])).toEqual([
      ['live', 1],
      ['live', 4],
      ['live', 5],
      ['live', 2],
    ]);
  });

  it('draws the last twelve months with the period’s own highlighted, the base by rate and the best customers', async () => {
    const s = await setup();
    await s.show();
    const months = s.wrapper.getComponent(BarChart);
    expect([months.props('labels')[11], months.props('highlight')]).toEqual(['dic', 11]);
    const [rates, customers] = s.wrapper.findAllComponents(BarList);
    expect(rates.props('items').map((item: { label: string; text: string }) => [plain(item.label), plain(item.text)])).toEqual([
      ['21 %', '96,40 €'],
      ['10 %', '1.878,70 €'],
      ['4 %', '910,80 €'],
    ]);
    expect(customers.props('items').map((item: { label: string }) => item.label)).toEqual(['FOSTER FOOD ESPAÑA, S.A.', 'Café Plaza']);
    expect(s.wrapper.text()).toContain('Por tipo de IVA');
  });

  it('a failed read says so on every figure and chart, with Retry', async () => {
    const s = await setup('en');
    await s.show();
    s.call.push(errorFrame(s.subId(SUMMARY), 'invoice.boom'));
    s.call.push(errorFrame(s.subId(BREAKDOWN), 'invoice.boom'));
    await flush();
    expect(s.wrapper.findAllComponents(StatCard).every((card) => card.props('error'))).toBe(true);
    expect(s.wrapper.getComponent(BarChart).props('error')).toBe(true);
  });

  it('«Download in Excel» saves the period’s documents as the invoice list exports them', async () => {
    const s = await setup();
    await s.show();
    const saved = browserDownloads();
    s.net.onApi(() => Response.json(EXCEL));
    await s.wrapper.get('[data-testid="invoice-revenue-export"]').trigger('click');
    await flush();
    await flush();
    expect(s.sent().map((call) => [call.path, call.query])).toEqual([
      ['/api/invoice/invoices/export', { issue_date_from: '2026-12-01', issue_date_to: '2026-12-18', as_income: 'true' }],
    ]);
    expect(saved.map((file) => file.name)).toEqual(['facturas.xlsx']);
    expect(toastError).not.toHaveBeenCalled();
  });
});
