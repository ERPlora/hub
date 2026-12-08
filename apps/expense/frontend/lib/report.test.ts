import { describe, expect, it } from 'vitest';

import { monthsChart } from './report';

const MONTHS = [
  { month: '2026-01-01', amount: 10000 },
  { month: '2026-02-01', amount: null },
  { month: '2026-12-01', amount: 10350 },
];

describe('monthsChart', () => {
  it('draws one bar per month in the expenses colour, the period last and highlighted', () => {
    const chart = monthsChart(MONTHS, 'en', 'Expenses by month');
    expect(chart.labels).toEqual(['Jan', 'Feb', 'Dec']);
    expect(chart.series).toEqual([{ label: 'Expenses by month', tone: 2, values: [10000, null, 10350] }]);
    expect(chart.highlight).toBe(2);
  });

  it('names the months in the language of the person, without the abbreviation dot', () => {
    expect(monthsChart(MONTHS, 'es', 'Gastos por mes').labels).toEqual(['ene', 'feb', 'dic']);
  });

  it('highlights nothing without months', () => {
    expect(monthsChart([], 'en', 'Expenses by month')).toEqual({
      labels: [], series: [{ label: 'Expenses by month', tone: 2, values: [] }], highlight: undefined,
    });
  });
});
