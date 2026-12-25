// The period of the Home's expense panel. The device keeps the kind of period chosen last (month, quarter, half or
// year), not the period itself, so the panel always opens on the one in course of that kind, as the dashboards of
// accounting apps do; going back with the arrows, or any dates chosen, lasts for the visit.
import { onPageReturn } from '@erplora/ui/sdk';
import { readonly, ref, watch } from 'vue';

import { todayIn } from '../../../../base/frontend/lib/zone';
import {
  changeExpensePeriodKind,
  currentExpensePeriod,
  type ExpensePeriodKind,
  type ExpensePeriodSelection,
} from '../lib/expensePeriod';

export const HOME_PERIOD_KEY = 'expense.home.period';

const KINDS: readonly string[] = ['month', 'quarter', 'half', 'year'];

type PeriodStorage = Pick<Storage, 'getItem' | 'setItem'>;

function rememberedKind(storage: PeriodStorage | undefined): ExpensePeriodKind {
  try {
    const kept = storage?.getItem(HOME_PERIOD_KEY) ?? '';
    return KINDS.includes(kept) ? (kept as ExpensePeriodKind) : 'month';
  } catch {
    return 'month';
  }
}

/** `today` is the day it is (`YYYY-MM-DD`), the business's when the panel knows its zone. */
export function useHomePeriod(
  storage: PeriodStorage | undefined = globalThis.localStorage,
  today: () => string = () => todayIn(undefined),
) {
  let kind = rememberedKind(storage);
  const inCourse = () => changeExpensePeriodKind(currentExpensePeriod(today()), kind);
  const selection = ref(inCourse());
  let chosen = false;
  function open(): void {
    chosen = false;
    selection.value = inCourse();
  }
  // The business's zone arrives after the panel is drawn: until something is chosen, the period follows the day.
  watch(today, () => chosen || open());
  // Ionic keeps the Home mounted under the screens opened from it: coming back to it is a new visit.
  onPageReturn(open);

  function choose(next: ExpensePeriodSelection | null): void {
    if (!next) return;
    chosen = true;
    selection.value = next;
    if (!KINDS.includes(next.kind)) return;
    kind = next.kind;
    try {
      storage?.setItem(HOME_PERIOD_KEY, next.kind);
    } catch (error) {
      console.warn('expense: could not keep the Home panel period in this browser', error);
    }
  }

  return { selection: readonly(selection), choose };
}
