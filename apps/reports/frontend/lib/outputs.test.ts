import { resolveIcon } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import { block } from '../__tests__/fixtures';
import type { BlockOut, BlockResultOut } from '../../../../frontend/generated/operation-types/reports';
import {
  availableViews,
  CHART_ICONS,
  chartOf,
  chartValueText,
  type ChartOutput,
  errorAction,
  figureText,
  panelOf,
  pinnable,
  tableOfChart,
  tableCell,
  tableCells,
  type TableOutput,
} from './outputs';

const CHART: ChartOutput = { type: 'chart', kind: 'line', title: 'Sales by day', labels: ['Mon', 'Tue'], values: [10, null], format: 'number' };
const FIGURE: BlockResultOut['outputs'][number] = { type: 'figure', label: 'Sales', value: 10, format: 'number' };
const TEXT: BlockResultOut['outputs'][number] = { type: 'text', text: 'Sales are up.' };
const TABLE: BlockResultOut['outputs'][number] = { type: 'table', columns: ['Day'], rows: [['Mon']], formats: {} };

function withOutputs(outputs: BlockResultOut['outputs'][number][], chart: BlockOut['chart'] = ''): BlockOut {
  return { ...block(), chart, result: { ...block().result!, outputs } };
}

describe('report outputs', () => {
  it('gives every chart kind its own baked icon', () => {
    expect(CHART_ICONS).toEqual({
      line: 'ion:trending-up-outline',
      bar: 'ion:bar-chart-outline',
      list: 'ion:list-outline',
    });
    for (const icon of Object.values(CHART_ICONS)) expect(resolveIcon(icon), icon).toBeTruthy();
  });

  it('formats figures in the language, converting currency from major to minor units', () => {
    const money = { currency: 'EUR', decimals: 2 };
    expect(figureText({ type: 'figure', label: 'Sales', value: 1234.5, format: 'currency' }, 'en', money)).toBe('€1,234.50');
    expect(figureText({ type: 'figure', label: 'Sales', value: 1234.5, format: 'currency' }, 'es', money)).toBe('1.234,50\u00a0€');
    expect(figureText({ type: 'figure', label: 'Share', value: 25, format: 'percent' }, 'en')).toBe('25%');
    expect(figureText({ type: 'figure', label: 'Sales', value: null, format: 'number' }, 'en')).toBe('—');
  });

  it('offers the chart kinds of a chart, its data staying a table apart', () => {
    const withoutChart = { ...block(), result: { ...block().result!, outputs: [] } };
    expect(availableViews(withoutChart)).toEqual([]);
    expect(availableViews({ ...block(), result: { ...block().result!, outputs: [CHART] } })).toEqual(['line', 'bar', 'list']);
    expect(chartOf({ ...block(), result: { ...block().result!, outputs: [CHART] } })).toEqual(CHART);
    expect(tableOfChart(CHART)).toEqual({ type: 'table', columns: ['Sales by day', 'Value'], rows: [['Mon', 10], ['Tue', null]], formats: {} });
  });

  it('writes the values of a chart as a figure of its format is written', () => {
    const money = { currency: 'EUR', decimals: 2 };
    const write = chartValueText({ ...CHART, format: 'currency' }, 'es', money);
    expect(write(19.8)).toBe('19,80\u00a0€');
    expect(write(null)).toBe('—');
    expect(chartValueText({ ...CHART, format: 'percent' }, 'en')(25)).toBe('25%');
    expect(chartValueText(CHART, 'en')(1234.5)).toBe('1,234.5');
  });

  it('keeps the format of a chart of amounts or percentages in the data table it is read as', () => {
    const money = { currency: 'EUR', decimals: 2 };
    const table = tableOfChart({ ...CHART, format: 'currency' });
    expect(table.formats).toEqual({ Value: 'currency' });
    expect(tableCells(table, 'es', money)[0][1]).toEqual({ text: '10,00\u00a0€', number: true });
    expect(tableOfChart({ ...CHART, format: 'percent' }).formats).toEqual({ Value: 'percent' });
    expect(tableOfChart(CHART).formats).toEqual({});
  });

  it('paints on the Home the first figure and the chart as the notebook draws it', () => {
    expect(panelOf(withOutputs([TEXT, FIGURE, { ...FIGURE, label: 'Tickets' }, CHART]))).toEqual({ figure: FIGURE, chart: CHART, view: 'line' });
    expect(panelOf(withOutputs([CHART], 'bar'))).toEqual({ figure: undefined, chart: CHART, view: 'bar' });
    expect(panelOf(withOutputs([CHART], 'table'))).toEqual({ figure: undefined, chart: CHART, view: 'line' });
    expect(panelOf(withOutputs([FIGURE]))).toEqual({ figure: FIGURE, chart: undefined, view: undefined });
  });

  it('offers the Home only to a block with a figure or a chart', () => {
    expect(pinnable(withOutputs([FIGURE]))).toBe(true);
    expect(pinnable(withOutputs([CHART]))).toBe(true);
    expect(pinnable(withOutputs([TEXT, TABLE]))).toBe(false);
    expect(pinnable({ ...block(), result: null })).toBe(false);
  });

  it('keeps table values readable and numbers in the language', () => {
    expect(tableCell(1234.5, 'es')).toBe('1.234,5');
    expect(tableCell(null, 'en')).toBe('—');
    expect(tableCell({ id: 1 }, 'en')).toBe('{"id":1}');
  });

  it('writes a column marked as amounts or percentages as its figures are written, and the rest as table values', () => {
    const money = { currency: 'EUR', decimals: 2 };
    const table: TableOutput = {
      type: 'table',
      columns: ['Method', 'Amount', 'Share', 'Tickets'],
      rows: [['Card', 665.6, 97.1, 12], ['Cash', null, 2.9, 1]],
      formats: { Amount: 'currency', Share: 'percent' },
    };
    expect(tableCells(table, 'es', money)).toEqual([
      [{ text: 'Card', number: false }, { text: '665,60\u00a0€', number: true }, { text: '97,1\u00a0%', number: true }, { text: '12', number: true }],
      [{ text: 'Cash', number: false }, { text: '—', number: false }, { text: '2,9\u00a0%', number: true }, { text: '1', number: true }],
    ]);
    expect(tableCells({ ...table, formats: {} }, 'en', money)[0][1]).toEqual({ text: '665.6', number: true });
  });

  it('chooses the recovery that belongs to each calculation error', () => {
    expect(errorAction('runner_unavailable')).toBe('retry');
    // Its own calculation failed, or none was written: running the same again fails the same way, so it is asked again.
    expect(errorAction('code_error')).toBe('again');
    expect(errorAction('bad_request')).toBe('again');
    expect(errorAction('timeout')).toBe('change');
    expect(errorAction('source_too_large')).toBe('change');
    expect(errorAction('source_forbidden')).toBe('none');
    expect(errorAction('assistant.quota_exceeded')).toBe('none');
    expect(errorAction('assistant.unavailable')).toBe('again');
    expect(errorAction('')).toBe('retry');
  });
});
