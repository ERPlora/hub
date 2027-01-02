// The revenue of a period as `invoice.invoice.revenue` and its breakdown answer it, for the tests of the panel and the
// report: Obrador Santa Ana at 18 December 2026, with 5 invoices and 38 tickets, against November.
import type { RevenueBreakdownOut, RevenueOut } from '../../../../frontend/generated/operation-types/invoice';

export function revenueOf(fields: Partial<RevenueOut> = {}): RevenueOut {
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
    daily: Array.from({ length: 18 }, (_, day) => (day + 1) * 16000),
    previous: {
      date_from: '2026-11-01',
      date_to: '2026-11-30',
      up_to: '2026-11-18',
      base: 257670,
      daily: Array.from({ length: 30 }, (_, day) => (day + 1) * 14300),
    },
    change: 12,
    ...fields,
  };
}

/** Nothing issued yet in December, and nothing in November. */
export const NOTHING = revenueOf({
  base: 0,
  tax: 0,
  total: 0,
  invoice_base: 0,
  ticket_base: 0,
  documents: 0,
  average: 0,
  pending_amount: 0,
  pending_count: 0,
  daily: Array<number>(18).fill(0),
  previous: null,
  change: null,
});

export function breakdownOf(fields: Partial<RevenueBreakdownOut> = {}): RevenueBreakdownOut {
  return {
    period: 'this_month',
    date_from: '2026-12-01',
    date_to: '2026-12-31',
    up_to: '2026-12-18',
    tax_kind: 'vat',
    months: Array.from({ length: 12 }, (_, index) => ({ month: `2026-${String(index + 1).padStart(2, '0')}-01`, base: 300000 + index * 1000 })),
    rates: [
      { rate: '21.00', base: 9640 },
      { rate: '10.00', base: 187870 },
      { rate: '4.00', base: 91080 },
    ],
    customers: [
      { name: 'FOSTER FOOD ESPAÑA, S.A.', base: 88000 },
      { name: 'Café Plaza', base: 50000 },
    ],
    ...fields,
  };
}
