// What the revenue panel of the Home and the revenue report say of `invoice.invoice.revenue` (INVOICE-F44, F45): the
// month in the title, the stretch counted, the change against the period before with its direction, the running line of
// the month against the month before and the last twelve months with the current one highlighted.
import { describe, expect, it } from 'vitest';

import type { RevenueBreakdownOut, RevenueOut } from '../../../../frontend/generated/operation-types/invoice';
import { plain } from './format';
import { dailyChart, isEmpty, monthsChart, panelNote, panelTitle, rangeText, trendOf } from './revenue';

/** The catalogue's texts, as `$t` fills them: the key and its values. */
const t = (key: string, named?: Record<string, unknown>) => (named ? `${key} ${JSON.stringify(named)}` : key);

function revenue(fields: Partial<RevenueOut> = {}): RevenueOut {
  return {
    period: 'this_month',
    date_from: '2026-12-01',
    date_to: '2026-12-31',
    up_to: '2026-12-18',
    tax_kind: 'vat',
    base: 288590,
    tax: 24454,
    total: 313044,
    invoice_base: 238500,
    ticket_base: 50090,
    documents: 43,
    average: 6711,
    pending_amount: 121000,
    pending_count: 3,
    daily: Array.from({ length: 18 }, (_, day) => (day + 1) * 100),
    previous: {
      date_from: '2026-11-01',
      date_to: '2026-11-30',
      up_to: '2026-11-18',
      base: 257670,
      daily: Array.from({ length: 30 }, (_, day) => (day + 1) * 50),
    },
    change: 12,
    ...fields,
  };
}

describe('the panel’s words', () => {
  it('names the month of the period in the person’s language, never moved by the device’s clock', () => {
    expect(panelTitle(revenue(), 'es', t)).toBe('invoice.revenue.panelTitle {"month":"diciembre"}');
    expect(panelTitle(revenue({ date_from: '2027-01-01' }), 'en', t)).toBe('invoice.revenue.panelTitle {"month":"January"}');
  });

  it('says the tax it leaves out and the days counted so far', () => {
    expect(panelNote(revenue(), t)).toBe(
      'invoice.revenue.panelNote {"tax":"invoice.revenue.taxKinds.vat","from":1,"to":18}',
    );
  });

  it('says whether it goes up, down or stays, against the same days of the month before, with its icon', () => {
    const up = trendOf(revenue(), 'es', t);
    // Intl puts a narrow no-break space before «%» in Spanish: compared as a plain space.
    expect({ ...up, label: plain(up?.label ?? '') }).toEqual({
      direction: 'up',
      label: 'invoice.revenue.trend.month {"change":"12 %","previous":"noviembre"}',
    });
    expect(trendOf(revenue({ change: -4 }), 'en', t)).toEqual({
      direction: 'down',
      label: 'invoice.revenue.trend.month {"change":"4%","previous":"November"}',
    });
    expect(trendOf(revenue({ change: 0 }), 'en', t)).toEqual({
      direction: 'flat',
      label: 'invoice.revenue.flat.month {"previous":"November"}',
    });
  });

  it('compares a quarter with the one before and a year with its year', () => {
    const quarter = revenue({ period: 'this_quarter', previous: { ...revenue().previous!, date_from: '2026-07-01' } });
    expect(trendOf(quarter, 'en', t)?.label).toBe('invoice.revenue.trend.quarter {"change":"12%"}');
    const year = revenue({ period: 'this_year', previous: { ...revenue().previous!, date_from: '2025-01-01' } });
    expect(trendOf(year, 'en', t)?.label).toBe('invoice.revenue.trend.year {"change":"12%","previous":"2025"}');
  });

  it('tells no change without a period before or with nothing in its stretch', () => {
    expect(trendOf(revenue({ previous: null, change: null }), 'en', t)).toBeUndefined();
    expect(trendOf(revenue({ change: null }), 'en', t)).toBeUndefined();
  });

  it('is empty only while nothing has been issued in the period', () => {
    expect(isEmpty(revenue())).toBe(false);
    expect(isEmpty(revenue({ base: 0, documents: 0, total: 0 }))).toBe(true);
    // A rectification alone is something to show.
    expect(isEmpty(revenue({ base: -1000, documents: 0, total: -1210 }))).toBe(false);
  });
});

describe('dailyChart', () => {
  it('draws the month day by day up to today against the whole month before, dashed in slate', () => {
    const chart = dailyChart(revenue(), 'es');
    expect(chart.labels).toEqual(Array.from({ length: 31 }, (_, day) => String(day + 1)));
    expect(chart.series[0]).toEqual({
      label: 'diciembre',
      tone: 1,
      values: [...revenue().daily, ...Array<null>(13).fill(null)],
    });
    expect(chart.series[1]).toEqual({
      label: 'noviembre',
      tone: 6,
      values: [...revenue().previous!.daily, null],
    });
  });

  it('draws the month alone when the month before has no documents', () => {
    expect(dailyChart(revenue({ previous: null, change: null }), 'en').series.map((item) => item.label)).toEqual(['December']);
  });
});

describe('the report', () => {
  it('says the days counted in the person’s language', () => {
    expect(plain(rangeText(revenue(), 'es'))).toMatch(/^1\s?[–-]\s?18 de diciembre de 2026$/);
    expect(plain(rangeText(revenue(), 'en'))).toMatch(/^December 1\s?[–-]\s?18, 2026$/);
  });

  it('draws the last twelve months by their short names, the period’s own highlighted', () => {
    const breakdown: RevenueBreakdownOut = {
      period: 'this_month',
      date_from: '2026-12-01',
      date_to: '2026-12-31',
      up_to: '2026-12-18',
      tax_kind: 'vat',
      months: Array.from({ length: 12 }, (_, index) => ({ month: `2026-${String(index + 1).padStart(2, '0')}-01`, base: index * 100 })),
      rates: [],
      customers: [],
    };
    const chart = monthsChart(breakdown, 'es', t);
    expect(chart.labels[0]).toBe('ene');
    expect(chart.labels[11]).toBe('dic');
    expect(chart.highlight).toBe(11);
    expect(chart.series).toEqual([
      { label: 'invoice.revenue.report.byMonth', tone: 1, values: Array.from({ length: 12 }, (_, index) => index * 100) },
    ]);
  });
});
