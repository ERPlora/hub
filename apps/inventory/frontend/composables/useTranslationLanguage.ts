import { useLive } from '@erplora/ui/sdk';
import { type ComputedRef, computed } from 'vue';

import { translationLanguage } from '../lib/translation';

/** The language the translations of this business are written in (INVENTORY-F38), read from the business. */
export function useTranslationLanguage(): ComputedRef<string> {
  const { data } = useLive('base.business.get', {});
  return computed(() => translationLanguage(data.value?.language ?? ''));
}
