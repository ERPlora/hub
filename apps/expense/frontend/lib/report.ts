import type { ChartSeries } from '@erplora/ui/components';

/** The colour of data the expenses take on every screen of the app (the «Expenses» figure, its bars). */
export const EXPENSES_TONE = 2;

export interface MonthAmount {
  month: string;
  amount: number | null;
}

function monthName(month: string, locale: string): string {
  const [year, number] = month.split('-').map(Number);
  const written = new Intl.DateTimeFormat(locale, { month: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(year, number - 1, 1)));
  return written.replace('.', '');
}

/** The expenses of the twelve months up to the period as `BarChart` draws them: the period's own month, the last one,
 *  highlighted. */
export function monthsChart(months: readonly MonthAmount[], locale: string, label: string) {
  const series: ChartSeries[] = [{ label, tone: EXPENSES_TONE, values: months.map((row) => row.amount) }];
  return {
    labels: months.map((row) => monthName(row.month, locale)),
    series,
    highlight: months.length ? months.length - 1 : undefined,
  };
}

/** The newest documents waiting for review: the Panel's list, and its «To review» figure is their total. */
export const REVIEW_QUEUE = { status: 'to_review', limit: 5, offset: 0 } as const;
/** The documents whose reading found no invoice data: only their total is read. */
export const NO_DATA = { no_data: true, limit: 1, offset: 0 } as const;
