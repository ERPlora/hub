// Types of apps/sale/schemas/figures.py for the SDK; what they follow, in ./fields.ts.
import type { TaxSettingsOut } from '../../../../frontend/generated/operation-types/tax';
import type { MethodType } from './fields';

export interface PeriodIn {
  date_from?: string;
  date_to?: string;
}

export interface MethodTotal {
  /** In the reader's language. */
  name: string;
  type: MethodType;
  gross_total: number;
  /** A refund may leave by another method than the charge's. */
  refunded_total: number;
  /** Below zero when it gave back more than it charged. */
  total_revenue: number;
}

export interface StatsOut {
  count: number;
  /** Refunds taken off. */
  total_revenue: number;
  avg_ticket: number;
  net_total: number;
  tax_total: number;
  discount_total: number;
  refunded_total: number;
  voided_count: number;
  /** The tax the period's sales were declared with, what its tax figure is named by; `null` when they
   *  declared more than one (or another tax). Without sales, the business territory's. */
  tax_kind: TaxSettingsOut['tax_kind'] | null;
  /** One row per payment method that moved money; what they are left with adds up to `total_revenue`. */
  by_payment_method: MethodTotal[];
}

export interface TodayOut {
  day: string;
  total: number;
  tickets: number;
}

export interface LastDaysOut {
  rows: { day: string; total: number }[];
}

export interface ByStaffOut {
  /** `refunded_total`: what refunds gave back on their lines; `total_revenue`: gross minus that;
   *  `voucher_sold_total`: what of it paid for vouchers they sold; `voucher_total`: what the voucher sessions they
   *  did are worth, no money of the period; `production_total`: revenue without the vouchers sold plus the sessions,
   *  what a commission is on. One row per professional, the most production first. */
  rows: {
    staff_id: string;
    sales_count: number;
    gross_total: number;
    net_total: number;
    tax_total: number;
    refunded_total: number;
    total_revenue: number;
    voucher_sold_total: number;
    voucher_total: number;
    production_total: number;
  }[];
}

export interface BusinessDayOut {
  today: string;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'sale.sale.stats': { input: PeriodIn; output: StatsOut };
    'sale.sale.today': { input: Record<string, never>; output: TodayOut };
    'sale.sale.last_7_days': { input: Record<string, never>; output: LastDaysOut };
    'sale.sale.by_staff': { input: PeriodIn; output: ByStaffOut };
    'sale.business_day.get': { input: Record<string, never>; output: BusinessDayOut };
  }
}
