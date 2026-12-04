// The revenue of a period, or its breakdown, followed live (INVOICE-F44, F45): what the Home's panels and the report
// read. Loading until the first answer; a failed read says so, never the figures it had; `retry` asks again.
import { useLive } from '@erplora/ui/sdk';
import { computed } from 'vue';

import type { RevenuePeriod } from '../operations/revenue';

type RevenueOp = 'invoice.invoice.revenue' | 'invoice.invoice.revenue_breakdown';

export function useRevenue<Op extends RevenueOp>(op: Op, period: () => RevenuePeriod) {
  const live = useLive(op, () => ({ period: period() }));
  const failed = computed(() => live.status.value === 'error');
  return {
    data: computed(() => (failed.value ? undefined : live.data.value)),
    loading: computed(() => !failed.value && live.data.value === undefined),
    failed,
    retry: live.refresh,
  };
}
