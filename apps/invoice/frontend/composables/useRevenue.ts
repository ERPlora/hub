// The revenue of a period and its breakdown, followed live (INVOICE-F44, F45): what the Home's panels and the report
// read. Loading until the first answer; a failed read says so, never the figures it had; `retry` asks again.
import { useLive } from '@erplora/ui/sdk';
import { computed, type Ref } from 'vue';

import type { RevenuePeriod } from '../operations/revenue';

interface Followed<T> {
  data: Readonly<Ref<T | undefined>>;
  status: Readonly<Ref<string>>;
  refresh: () => void;
}

function states<T>(live: Followed<T>) {
  const failed = computed(() => live.status.value === 'error');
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
