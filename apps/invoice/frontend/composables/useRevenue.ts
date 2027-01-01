// The revenue of a period and its breakdown, followed live (INVOICE-F44, F45): what the Home's panels and the report
// read; and what the documents of the Invoices list add up to, for its search and filters (INVOICE-F16). Loading until
// the first answer; a failed read says so, never the figures it had; `retry` asks again.
import { type ApiError, type LiveStatus, useLive } from '@erplora/ui/sdk';
import { computed, type Ref } from 'vue';

import { readFailed } from '../../../../base/frontend/lib/live-read';
import type { InvoiceFiltersIn } from '../operations/invoices';
import type { RevenuePeriod } from '../operations/revenue';

interface Followed<T> {
  data: Readonly<Ref<T | undefined>>;
  status: Readonly<Ref<LiveStatus>>;
  error: Readonly<Ref<ApiError | null>>;
  refresh: () => void;
}

function states<T>(live: Followed<T>) {
  const failed = computed(() => readFailed(live.status.value, live.error.value, live.data.value !== undefined));
  return {
    data: computed(() => (failed.value ? undefined : live.data.value)),
    loading: computed(() => !failed.value && live.data.value === undefined),
    failed,
    retry: live.refresh,
  };
}

export const useRevenue = (period: () => RevenuePeriod) =>
  states(useLive('invoice.invoice.revenue', () => ({ period: period() })));

export const useRevenueBreakdown = (period: () => RevenuePeriod) =>
  states(useLive('invoice.invoice.revenue_breakdown', () => ({ period: period() })));

export const useInvoiceTotals = (filters: () => InvoiceFiltersIn) =>
  states(useLive('invoice.invoice.totals', () => filters()));
