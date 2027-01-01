// How a tax list says a failure of its read: the app off or no permission replace the list with a notice
// (PageNotices); a filter the server refused (a 422 of the list) is said under that filter and the rows stay; any
// other failure is the table's error state, with Retry.
import type { ApiError, LiveStatus } from '@erplora/ui/sdk';
import { computed, type Ref } from 'vue';

import { readFailed } from '../../../../base/frontend/lib/live-read';
import { blockingError } from '../components/PageNotices.vue';

export function useListErrors(
  error: Readonly<Ref<ApiError | null | undefined>>,
  status: Readonly<Ref<LiveStatus>>,
  data: Readonly<Ref<unknown>>,
) {
  const blocked = computed(() => blockingError(error.value));
  const filterErrors = computed(() => error.value?.fields ?? {});
  const tableError = computed(() => (readFailed(status.value, error.value ?? null, data.value !== undefined) && !Object.keys(filterErrors.value).length ? error.value?.message : undefined));
  return { blocked, filterErrors, tableError };
}
