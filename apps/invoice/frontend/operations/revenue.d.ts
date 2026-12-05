// Types of apps/invoice/schemas/revenue.py for the SDK, written by hand as ./fields.d.ts.

export type RevenuePeriod = 'this_month' | 'last_month' | 'this_quarter' | 'this_year';

export interface RevenueIn {
  period?: RevenuePeriod;
}

interface PeriodOut {
  period: RevenuePeriod;
  date_from: string;
  date_to: string;
  up_to: string;
  tax_kind: string;
}

export interface PreviousRevenueOut {
  date_from: string;
  date_to: string;
  up_to: string;
  base: number;
  daily: number[];
}

export interface RevenueOut extends PeriodOut {
  base: number;
  tax: number;
  total: number;
  invoice_base: number;
  ticket_base: number;
  documents: number;
  average: number;
  pending_amount: number;
  pending_count: number;
  daily: number[];
  previous: PreviousRevenueOut | null;
  change: number | null;
}

export interface RevenueBreakdownOut extends PeriodOut {
  months: { month: string; base: number }[];
  rates: { rate: string; base: number }[];
  customers: { name: string; base: number }[];
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'invoice.invoice.revenue': { input: RevenueIn; output: RevenueOut };
    'invoice.invoice.revenue_breakdown': { input: RevenueIn; output: RevenueBreakdownOut };
  }
}
