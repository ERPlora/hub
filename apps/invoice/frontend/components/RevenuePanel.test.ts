// «Revenue of December», large (INVOICE-F44): the Home's card of the month's revenue without tax, with tax under it,
// its change against the same days of the month before with its icon, the running line of the month over the month
// before's and, at its foot, the invoices, the tickets and what is still to be collected. The whole card leads to the
// report; loading, failing or with nothing issued it opens nothing, and with nothing issued it offers a new invoice.
import { LineChart, StatCard } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';

import { ACCOUNTANT, business, errorFrame, flush, mountInvoice } from '../__tests__/mount-invoice';
import { NOTHING, revenueOf } from '../__tests__/revenue';
import { plain } from '../lib/format';
import RevenuePanel from './RevenuePanel.vue';

const OP = 'invoice.invoice.revenue';

async function setup(options: { locale?: 'en' | 'es'; session?: typeof ACCOUNTANT } = {}) {
  const m = await mountInvoice(RevenuePanel, { path: '/', locale: options.locale ?? 'es', session: options.session });
  const call = await m.live();
  await m.result('base.business.get', business());
  const panel = () => m.wrapper.get('[data-testid="invoice-revenue-panel"]');
  const text = (selector: string) => plain(m.wrapper.get(selector).text());
  /** A term of the card's foot and its value, as a person reads them. */
  const term = (selector: string) => plain([...m.wrapper.get(selector).element.children].map((part) => part.textContent?.trim()).join(' '));
  return { ...m, call, panel, text, term };
}

describe('RevenuePanel', () => {
  it('is the figure card loading, opening nothing, until this month’s revenue answers', async () => {
    const s = await setup();
    expect(s.params(OP)).toEqual([{ period: 'this_month' }]);
    expect(s.wrapper.getComponent(StatCard).props('loading')).toBe(true);
    expect(s.wrapper.find('a').exists()).toBe(false);
  });

  it('says the month, the days counted, the figure without and with tax and its change, and leads to the report', async () => {
    const s = await setup();
    await s.result(OP, revenueOf());
    const link = s.panel();
    expect([link.element.tagName, link.attributes('href')]).toEqual(['A', '/invoice/revenue']);
    expect(plain(link.attributes('aria-label') ?? '')).toBe('Ingresos de diciembre: 2.885,90 € sin IVA. Abrir el informe de ingresos');
    expect(s.text('.ep-stat-card__label')).toBe('Ingresos de diciembre');
    expect(s.text('.ep-stat-card__note')).toBe('Sin IVA · del 1 al 18');
    expect(s.text('.ep-stat-card__value')).toBe('2.885,90 €');
    expect(s.text('[data-testid="invoice-revenue-gross"]')).toBe('3.130,44 € con IVA');
    expect(s.panel().get('.ep-stat-card__trend').attributes('data-trend')).toBe('success');
    expect(s.text('.ep-stat-card__trend')).toBe('12 % frente a noviembre');
  });

  it('draws December up to today over the whole of November', async () => {
    const s = await setup();
    await s.result(OP, revenueOf());
    const chart = s.wrapper.getComponent(LineChart);
    expect(chart.props('series').map((item: { label: string; tone: number }) => [item.label, item.tone])).toEqual([
      ['diciembre', 1],
      ['noviembre', 6],
    ]);
    expect(chart.props('labels')).toHaveLength(31);
  });

  it('without a month before draws December alone and tells no change', async () => {
    const s = await setup();
    await s.result(OP, revenueOf({ previous: null, change: null }));
    expect(s.wrapper.getComponent(LineChart).props('series')).toHaveLength(1);
    expect(s.wrapper.find('.ep-stat-card__trend').exists()).toBe(false);
  });

  it('ends with the invoices, the tickets and what is still to be collected, which goes when nothing is', async () => {
    const s = await setup();
    await s.result(OP, revenueOf());
    expect(s.term('[data-testid="invoice-revenue-invoices"]')).toBe('Facturas 2.385,00 €');
    expect(s.term('[data-testid="invoice-revenue-tickets"]')).toBe('Tiques 500,90 €');
    expect(s.term('[data-testid="invoice-revenue-pending"]')).toBe('Pendiente de cobro 1.210,00 € · 3 facturas');
    await s.result(OP, revenueOf({ pending: 0, pending_count: 0 }), {}, 2);
    expect(s.wrapper.find('[data-testid="invoice-revenue-pending"]').exists()).toBe(false);
  });

  it('with nothing issued says so, opens nothing and offers a new invoice to whoever may issue one', async () => {
    const s = await setup();
    await s.result(OP, NOTHING);
    expect(s.panel().element.tagName).toBe('ARTICLE');
    expect(s.text('[data-testid="invoice-revenue-empty"]')).toContain('Aún no has emitido nada este mes');
    await s.wrapper.get('[data-testid="invoice-revenue-new"]').trigger('click');
    await flush();
    expect(s.router.currentRoute.value.fullPath).toBe('/invoice/invoices/new');
    const accountant = await setup({ session: ACCOUNTANT });
    await accountant.result(OP, NOTHING);
    expect(accountant.wrapper.find('[data-testid="invoice-revenue-new"]').exists()).toBe(false);
  });

  it('a failed read is the figure card’s error with Retry, opening nothing', async () => {
    const s = await setup({ locale: 'en' });
    await s.result(OP, revenueOf());
    s.call.push(errorFrame(s.subId(OP), 'invoice.boom'));
    await flush();
    expect(s.wrapper.getComponent(StatCard).props('error')).toBe(true);
    expect(s.wrapper.find('a').exists()).toBe(false);
  });
});
