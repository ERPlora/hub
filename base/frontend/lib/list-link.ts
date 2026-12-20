// The link of a DataTable to a list its page reads its own way, not with `useServerTable`'s query (a read that takes
// `descending`, the drafts of the mail inbox): «Download» and «Analyze» read the operation with its parameters then.
import type { DataTableLink } from '@erplora/ui/components';
import { computed } from 'vue';

export function listLink(operation: string, params: () => object): DataTableLink {
  return { listQuery: computed(() => ({ operation, params: { ...params() } })) };
}
