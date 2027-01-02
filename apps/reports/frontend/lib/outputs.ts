import { formatMoney, formatPercent, formatQuantity, type Money } from '@erplora/ui/components';

import type { BlockOut, BlockResultOut, ChartOut } from '../../../../frontend/generated/operation-types/reports';

export type ChartOutput = Extract<BlockResultOut['outputs'][number], { type: 'chart' }>;
export type FigureOutput = Extract<BlockResultOut['outputs'][number], { type: 'figure' }>;
export type TableOutput = Extract<BlockResultOut['outputs'][number], { type: 'table' }>;
export type Recovery = 'retry' | 'again' | 'change' | 'none';

/** What a block paints as a panel of the Home: its first figure and its chart, drawn as the notebook draws it. */
export interface BlockPanelView {
  figure: FigureOutput | undefined;
  chart: ChartOutput | undefined;
  view: ChartOut['kind'] | undefined;
}

export const CHART_ICONS: Record<ChartOut['kind'], string> = {
  line: 'ion:trending-up-outline',
  bar: 'ion:bar-chart-outline',
  list: 'ion:list-outline',
};

export function figureText(output: FigureOutput, locale: string, money?: Money): string {
  if (output.value === null) return '—';
  if (output.format === 'currency') return formatMoney(Math.round(output.value * 10 ** (money?.decimals ?? 0)), locale, money);
  return output.format === 'percent' ? formatPercent(output.value, locale) : formatQuantity(output.value, locale);
}

/** The values of a chart, written as a figure of its format is written. */
export function chartValueText(chart: ChartOutput, locale: string, money?: Money): (value: number | null) => string {
  return (value) => figureText({ type: 'figure', label: '', value, format: chart.format }, locale, money);
}

export function chartOf(block: BlockOut): ChartOutput | undefined {
  return block.result?.outputs.find((output): output is ChartOutput => output.type === 'chart');
}

export function panelOf(block: BlockOut): BlockPanelView {
  const chart = chartOf(block);
  const figure = block.result?.outputs.find((output): output is FigureOutput => output.type === 'figure');
  const chosen = block.chart === 'table' ? '' : block.chart;
  return { figure, chart, view: chart ? chosen || chart.kind : undefined };
}

export function pinnable(block: BlockOut): boolean {
  const { figure, chart } = panelOf(block);
  return Boolean(figure || chart);
}

export function availableViews(block: BlockOut): ChartOut['kind'][] {
  return chartOf(block) ? ['line', 'bar', 'list'] : [];
}

export function tableOfChart(chart: ChartOutput, valueLabel = 'Value'): TableOutput {
  return {
    type: 'table',
    columns: [chart.title || valueLabel, valueLabel],
    rows: chart.labels.map((label, index) => [label, chart.values[index] ?? null]),
    formats: chart.format === 'number' ? {} : { [valueLabel]: chart.format },
  };
}

export function tableCell(value: unknown, locale: string): string {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'number') return formatQuantity(value, locale);
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

export interface TableCellView {
  text: string;
  number: boolean;
}

/** The cells of a table as the person reads them: a column its code marked as amounts or percentages, as a figure of
 *  that format is written. */
export function tableCells(output: TableOutput, locale: string, money?: Money): TableCellView[][] {
  const formats = output.columns.map((column) => output.formats?.[column]);
  return output.rows.map((row) =>
    row.map((value, at) => {
      const format = formats[at];
      if (typeof value !== 'number') return { text: tableCell(value, locale), number: false };
      const text = format ? figureText({ type: 'figure', label: '', value, format }, locale, money) : tableCell(value, locale);
      return { text, number: true };
    }),
  );
}

/** Its own calculation failed, or none was written: running the same again would fail the same way. */
const ITS_OWN = new Set(['code_error', 'bad_request', 'assistant.unavailable']);

/** What a block that failed offers, by why it failed: nothing a retry mends (its data out of reach, the plan's
 *  messages spent), a change (too slow, too much data), asking for it again (its own calculation failed), or
 *  calculating it again (the function did not answer). */
export function errorAction(reason: string | undefined): Recovery {
  if (reason === 'source_forbidden' || reason === 'source_unavailable' || reason === 'assistant.quota_exceeded') return 'none';
  if (reason === 'timeout' || reason === 'source_too_large' || reason === 'output_too_large') return 'change';
  return reason && ITS_OWN.has(reason) ? 'again' : 'retry';
}
