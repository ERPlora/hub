// The inbox's list, live: the conversations of the chosen account (or all of the person's) and view, with the search,
// the filters and the order, in pages of 50; anything that changes which rows there are starts again from the first
// page. The account, the view and the order are kept in the address, as the table keeps the search and the filters.
// The unread conversations of each view come with every page, whatever the search and the filters.
import { computed, ref, watch } from 'vue';
import { useLiveList, useTablePages } from '@erplora/ui/components';

import { useAddressChoice, useAddressValue } from '../../../../base/frontend/lib/address-choice';
import type { ConversationListIn, EmailAccountOut } from '../../../../frontend/generated/operation-types/email_inbox';

/** The filters of the list, as the server takes them. */
export type InboxFilters = Pick<ConversationListIn, 'status' | 'assigned' | 'unread' | 'customer_id' | 'awaiting_reply' | 'received_since'>;

/** The longest search the server takes. */
const MAX_SEARCH = 120;

const VIEWS: readonly NonNullable<ConversationListIn['view']>[] = ['important', 'other'];
const ORDERS: readonly NonNullable<ConversationListIn['order']>[] = ['newest', 'oldest'];

/** `accounts`: the person's, once they are known. */
export function useInboxList(accounts: () => readonly EmailAccountOut[] | undefined) {
  /** `''` is «All»: also for an account that is not, or no longer, the person's. Picking one leaves «Drafts» and
   *  «Scheduled» in the same step of the address. */
  const accountId = useAddressValue('account', {
    valid: (said) => accounts()?.some((row) => row.id === said) ?? true,
    fallback: () => '',
    alongside: () => ({ folder: null }),
  });
  const view = useAddressChoice('view', VIEWS);
  const search = ref('');
  const order = useAddressChoice('order', ORDERS);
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

  const filtered = computed(() => search.value.trim() !== '' || Object.keys(filters.value).length > 0);

  const unread = computed(() => {
    const figures = (live.data.value?.unread ?? []).filter((row) => !accountId.value || row.account_id === accountId.value);
    return figures.reduce((sum, row) => ({ important: sum.important + row.important, other: sum.other + row.other }), { important: 0, other: 0 });
  });

  return { accountId, view, search, order, filters, windows, filtered, unread, query, ...live };
}
