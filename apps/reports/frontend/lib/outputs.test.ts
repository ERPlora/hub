import { describe, expect, it } from 'vitest';

import { block } from '../__tests__/fixtures';
import { availableViews, chartOf, type ChartOutput, errorAction, figureText, tableOfChart, tableCell } from './outputs';

const CHART: ChartOutput = { type: 'chart', kind: 'line', title: 'Sales by day', labels: ['Mon', 'Tue'], values: [10, null] };

describe('report outputs', () => {
  it('formats figures in the language, converting currency from major to minor units', () => {
    const money = { currency: 'EUR', decimals: 2 };
    expect(figureText({ type: 'figure', label: 'Sales', value: 1234.5, format: 'currency' }, 'en', money)).toBe('€1,234.50');
    expect(figureText({ type: 'figure', label: 'Sales', value: 1234.5, format: 'currency' }, 'es', money)).toBe('1.234,50\u00a0€');
    expect(figureText({ type: 'figure', label: 'Share', value: 25, format: 'percent' }, 'en')).toBe('25 %');
    expect(figureText({ type: 'figure', label: 'Sales', value: null, format: 'number' }, 'en')).toBe('—');
  });

  it('offers every supported view of a chart and its data as a table', () => {
    const withoutChart = { ...block(), result: { ...block().result!, outputs: [] } };
    expect(availableViews(withoutChart)).toEqual([]);
    expect(availableViews({ ...block(), result: { ...block().result!, outputs: [CHART] } })).toEqual(['line', 'bar', 'list', 'table']);
    expect(chartOf({ ...block(), result: { ...block().result!, outputs: [CHART] } })).toEqual(CHART);
    expect(tableOfChart(CHART)).toEqual({ type: 'table', columns: ['Sales by day', 'Value'], rows: [['Mon', 10], ['Tue', null]] });
  });

  it('keeps table values readable and numbers in the language', () => {
    expect(tableCell(1234.5, 'es')).toBe('1.234,5');
    expect(tableCell(null, 'en')).toBe('—');
    expect(tableCell({ id: 1 }, 'en')).toBe('{"id":1}');
  });

  it('chooses the recovery that belongs to each calculation error', () => {
    expect(errorAction('runner_unavailable')).toBe('retry');
    expect(errorAction('code_error')).toBe('retry');
    expect(errorAction('timeout')).toBe('change');
    expect(errorAction('source_too_large')).toBe('change');
    expect(errorAction('source_forbidden')).toBe('none');
    expect(errorAction('')).toBe('retry');
  });
});
