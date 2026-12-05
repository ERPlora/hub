import { formatMoney, formatQuantity, type Money } from '@erplora/ui/components';

import type { BlockOut, ChartKind, Output } from '../operations';

export type ChartOutput = Extract<Output, { type: 'chart' }>;
export type TableOutput = Extract<Output, { type: 'table' }>;
export type Recovery = 'retry' | 'change' | 'none';

export const CHART_ICONS: Record<ChartKind, string> = {
  line: 'ion:trending-up-outline',
  bar: 'ion:bar-chart-outline',
  list: 'ion:list-outline',
};

export function figureText(output: Extract<Output, { type: 'figure' }>, locale: string, money?: Money): string {
  if (output.value === null) return '—';
  if (output.format === 'currency') return formatMoney(Math.round(output.value * 10 ** (money?.decimals ?? 0)), locale, money);
  const value = formatQuantity(output.value, locale);
  return output.format === 'percent' ? `${value} %` : value;
}

export function chartOf(block: BlockOut): ChartOutput | undefined {
  return block.result?.outputs.find((output): output is ChartOutput => output.type === 'chart');
}

export function availableViews(block: BlockOut): ChartKind[] {
  return chartOf(block) ? ['line', 'bar', 'list'] : [];
}

export function tableOfChart(chart: ChartOutput, valueLabel = 'Value'): TableOutput {
  return {
    type: 'table',
    columns: [chart.title || valueLabel, valueLabel],
    rows: chart.labels.map((label, index) => [label, chart.values[index] ?? null]),
  };
}

export function tableCell(value: unknown, locale: string): string {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'number') return formatQuantity(value, locale);
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

export function errorAction(code: string | undefined): Recovery {
  if (code === 'source_forbidden' || code === 'source_unavailable') return 'none';
  if (code === 'timeout' || code === 'source_too_large' || code === 'output_too_large') return 'change';
  return 'retry';
}
