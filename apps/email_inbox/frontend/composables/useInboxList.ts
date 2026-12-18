// The inbox's list, live: the conversations of the chosen account (or all of the person's) and view, with the search,
// the filters and the order, in pages of 50; anything that changes which rows there are starts again from the first
// page. The unread conversations of each view come with every page, whatever the search and the filters.
import { computed, ref, watch } from 'vue';

import { useLiveList } from '../../../../base/frontend/lib/live-list';
import { useTablePages } from '../../../../base/frontend/lib/server-table';
import type { ConversationListIn, ListOrder, ViewName } from '../operations/conversations';

/** The filters of the list, as the server takes them. */
export type InboxFilters = Pick<ConversationListIn, 'status' | 'assigned' | 'unread' | 'customer_id' | 'awaiting_reply' | 'received_since'>;

/** The longest search the server takes. */
const MAX_SEARCH = 120;

export function useInboxList() {
  const accountId = ref('');
  const view = ref<ViewName>('important');
  const search = ref('');
  const order = ref<ListOrder>('newest');
  const filters = ref<InboxFilters>({});
  const windows = useTablePages();

  watch([accountId, view, search, order, filters], () => windows.goToPage(0), { deep: true });

  const query = computed<ConversationListIn>(() => {
    const text = search.value.trim().slice(0, MAX_SEARCH);
    return {
      ...(accountId.value ? { account_id: accountId.value } : {}),
      view: view.value,
      ...(text ? { search: text } : {}),
      order: order.value,
      ...filters.value,
    };
  });

  const live = useLiveList('email_inbox.conversation.list', () => query.value, () => windows.windows.value);
  windows.followResult(live.data);

  const filtered = computed(() => search.value.trim() !== '' || Object.keys(filters.value).length > 0);

  const unread = computed(() => {
    const figures = (live.data.value?.unread ?? []).filter((row) => !accountId.value || row.account_id === accountId.value);
    return figures.reduce((sum, row) => ({ important: sum.important + row.important, other: sum.other + row.other }), { important: 0, other: 0 });
  });

  return { accountId, view, search, order, filters, windows, filtered, unread, query, ...live };
}
