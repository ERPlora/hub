// The period of a tips screen: «Today» to begin with, «7 days» or «30 days», counted back from the hub's business day,
// which is read on opening and again on every change of period (the day may have turned while the screen was open). It
// is in the address (`period`), so a reload or a link opens the screen on it.
import { computed, type ComputedRef, onMounted, type Ref, watch } from 'vue';

import { type DayBounds, periodBounds } from '../../../sale/frontend/components/sales/period';
import { useBusinessDay } from '../../../sale/frontend/components/sales/useBusinessDay';
import { useAddressChoice } from '../../../../base/frontend/lib/address-choice';

export const PERIODS = ['today', 'week', 'month'] as const;
export type Period = (typeof PERIODS)[number];

export interface TipPeriod {
  period: Readonly<Ref<Period>>;
  /** The business days it covers, both included. */
  bounds: ComputedRef<DayBounds>;
  /** The hub's business day, an ISO day: what the period counts back from. */
  today: Readonly<Ref<string>>;
  /** Moves to `value` when it is one of `PERIODS`. */
  pick: (value: unknown) => void;
}

export function usePeriod(): TipPeriod {
  const day = useBusinessDay();
  onMounted(() => void day.read());
  const period = useAddressChoice('period', PERIODS);
  // Asked once the address says the new period, so its answer never races the pick.
  watch(period, () => void day.read());
  const bounds = computed(() => periodBounds(period.value, day.today.value));
  function pick(value: unknown): void {
    if (PERIODS.includes(value as Period)) period.value = value as Period;
  }
  return { period, bounds, today: day.today, pick };
}
