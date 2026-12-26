// The rates of the items of the catalog on a sheet, followed live (INVOICE-F47): each takes those of its tax category on
// the document's date, asked for again when an item of another category or another date is chosen.
import { useLive } from '@erplora/ui/sdk';
import { computed, type Ref, watch } from 'vue';

import type { DraftLine } from '../components/lines';
import { atCategoryRates, type CategoryRates, ratesBy } from '../lib/categoryRates';
import type { SheetReads } from '../lib/sheetReads';
import { useLocale } from './useT';

/** The date a sheet is priced on: empty is today, and `null` one that can no longer change, which keeps its own rates. */
export type PricedOn = () => string | null;

export function useCategoryRates(read: SheetReads['categoryRates'], lines: Ref<DraftLine[]>, date: PricedOn) {
  const locale = useLocale();
  const categories = computed(() => (date() === null ? [] : [...new Set(lines.value.flatMap((line) => line.taxCategoryKey ?? []))].sort()));
  const live = useLive(read, () => ({ categories: categories.value, ...(date() ? { date: date() as string } : {}) }));
  const rates = computed<CategoryRates>(() => (categories.value.length ? ratesBy(live.data.value) : new Map()));
  /** The rates of what is on the sheet are on their way: its total is not known yet. */
  const pending = computed(() => categories.value.length > 0 && live.status.value === 'loading');

  watch([rates, lines], () => (lines.value = atCategoryRates(lines.value, rates.value, locale.value)));

  /** Once the rates are here, or cannot be read. */
  function settled(): Promise<void> {
    if (!pending.value) return Promise.resolve();
    return new Promise((resolve) => watch(pending, () => resolve(), { once: true, flush: 'post' }));
  }

  return { rates, pending, settled };
}
