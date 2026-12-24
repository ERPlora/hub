// What «Next number» says while a series or the quotes' numbering is being changed: the server's number for what is
// typed, the saved one until the server answers, and a dash while what is typed is something it would refuse.
import type { UseLive } from '@erplora/ui/sdk';
import { computed, type ComputedRef } from 'vue';

type Preview = Pick<UseLive<{ next_number: string }>, 'data' | 'error'>;

export function nextNumberShown(preview: Preview, saved: () => string): ComputedRef<string> {
  return computed(() => (preview.error.value ? '—' : (preview.data.value?.next_number ?? saved())));
}
