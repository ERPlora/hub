<script setup lang="ts">
// The conversations' table: the live `chat.conversation.list` in a server-side DataTable, the newest message first, 50 a
// page — the customer (in bold while something is unread), the start of the last message, when it came on the
// business's clock, open or closed (and «Blocked» for a blocked visitor) and unread —; a row asks to open its conversation. On the conversations' screen it is
// searched and filtered on the server, downloaded and kept in the address; in the topbar's window, over any screen, it is
// the plain list, which leaves that screen's address alone.
import {
  type DataTableAction,
  type DataTableColumn,
  DataTable,
  EmptyState,
  InlineFeedback,
  StatusPill,
} from '@erplora/ui/components';
import { useLive } from '@erplora/ui/sdk';
import { useSession } from '@erplora/ui/shell';
import { computed, watch } from 'vue';

import { stepBackWhenEmptied } from '../../../../base/frontend/lib/emptied-page';
import { listTime } from '../../../../base/frontend/lib/list-time';
import { useServerPage } from '../../../../base/frontend/lib/server-page';
import { useLocale, useT } from '../../../../base/frontend/lib/translate';
import { useBusinessZone } from '../../../../base/frontend/lib/zone';
import type { ConversationListIn, ConversationOut, ConversationStatus } from '../operations';

const props = defineProps<{ inWindow?: boolean }>();
const emit = defineEmits<{ open: [id: string]; blocked: [blocked: boolean] }>();

const STATUSES: readonly ConversationStatus[] = ['open', 'closed'];
const STATUS_TONES = { open: 'success', closed: 'neutral' } as const;
/** The failures that replace the list with a notice, by the hook they paint. */
const BLOCKING: Record<string, 'inactive' | 'forbidden'> = { app_inactive: 'inactive', permission_denied: 'forbidden' };

const t = useT();
const locale = useLocale();
const zone = useBusinessZone();
const session = useSession();
const seesContact = computed(() => session.can('base.view_customer_contact'));
const hook = props.inWindow ? 'chat-bar-conversations' : 'chat-conversations';

const table = useServerPage({ sort: 'last_message_at', dir: 'desc' });
/** What the list is asked for, without its page: also the query the table's «Download» reads. */
const query = computed((): Omit<ConversationListIn, 'limit' | 'offset'> => {
  const { status, unread } = table.filters.value;
  return {
    ...(table.words.value ? { search: table.words.value } : {}),
    ...(status === 'open' || status === 'closed' ? { status } : {}),
    ...(unread === 'true' || unread === 'false' ? { unread: unread === 'true' } : {}),
  };
});
const { data: result, status, error, refresh } = useLive('chat.conversation.list', () => ({ ...query.value, ...table.window.value }));
stepBackWhenEmptied(result, table.pageSize, table.goToPage);
const blocked = computed(() => BLOCKING[error.value?.code ?? ''] ?? null);
watch(blocked, (now) => emit('blocked', !!now));

const when = (value: unknown) => listTime(value as string, { locale: locale.value, yesterday: t('chat.conversations.yesterday'), timeZone: zone.value });
const statusWord = (value: unknown) => t(`chat.conversations.status.${String(value)}`);
const unreadWord = (value: unknown) => (value ? t('chat.conversations.unread') : '—');

const actions = computed<DataTableAction<ConversationOut>[]>(() => [
  { id: 'open', label: t('chat.conversations.open'), icon: 'ion:chatbubbles-outline', pinned: true, color: 'primary' },
]);

/** The filters of the screen's table; the window's list has none. */
const filtered = (filter: DataTableColumn<ConversationOut>['filter']) => (props.inWindow ? {} : { filter });

const columns = computed<DataTableColumn<ConversationOut>[]>(() => [
  { key: 'display_name', label: t('chat.conversations.columns.customer'), cell: 'customer' },
  { key: 'last_message_preview', label: t('chat.conversations.columns.lastMessage'), priority: 5, minWidth: '12rem' },
  { key: 'last_message_at', label: t('chat.conversations.columns.time'), priority: 1, format: when },
  {
    key: 'status',
    label: t('chat.conversations.columns.status'),
    priority: 3,
    cell: 'status',
    format: statusWord,
    ...filtered({ type: 'select', options: STATUSES.map((value) => ({ value, label: statusWord(value) })) }),
  },
  {
    key: 'unread',
    label: t('chat.conversations.columns.unread'),
    priority: 4,
    format: unreadWord,
    ...filtered({ type: 'boolean' }),
    exportOptions: [
      { value: 'true', label: t('chat.conversations.unread') },
      { value: 'false', label: t('chat.conversations.read') },
    ],
  },
]);
</script>

<template>
  <InlineFeedback
    v-if="status === 'reconnecting'"
    class="ion-margin-bottom"
    tone="warning"
    :data-testid="`${hook}-reconnecting`"
  >
    {{ $t('chat.conversations.reconnecting') }}
  </InlineFeedback>
  <InlineFeedback
    v-if="blocked"
    tone="warning"
    :data-testid="`${hook}-${blocked}`"
    :heading="blocked === 'inactive' ? $t('chat.conversations.appInactive') : $t('chat.conversations.forbidden')"
  />
  <DataTable
    v-if="!blocked"
    v-model:search="table.search.value"
    :testid="hook"
    fill
    server-side
    :searchable="!inWindow"
    row-clickable
    :list-query="inWindow ? undefined : { operation: 'chat.conversation.list', params: { ...query } }"
    :filters="table.filters.value"
    :rows="result?.rows ?? []"
    :total="result?.total ?? 0"
    :page="table.page.value"
    :page-size="table.pageSize.value"
    :max-window="table.max"
    :entity-label="{ one: $t('chat.conversations.entity.one'), many: $t('chat.conversations.entity.many') }"
    :loading="status === 'loading'"
    :error="status === 'error' ? $t('chat.conversations.loadError') : undefined"
    :search-placeholder="$t(seesContact ? 'chat.conversations.search' : 'chat.conversations.searchWithoutContact')"
    :labels="{ loadError: $t('chat.conversations.loadError'), retry: $t('chat.conversations.retry') }"
    :actions="actions"
    :columns="columns"
    :route-query="!inWindow"
    @filters-change="table.setFilters"
    @page-change="table.goToPage"
    @load-more="table.loadMore"
    @page-size-change="table.setPageSize"
    @row-click="(row: ConversationOut) => emit('open', row.id)"
    @action="(event) => event.actionId === 'open' && emit('open', event.row.id)"
    @retry="refresh()"
  >
    <template #customer="{ row }">
      <strong
        v-if="row.unread"
        :data-testid="`${hook}-unread-name`"
      >{{ row.display_name }}</strong>
      <span v-else>{{ row.display_name }}</span>
    </template>
    <template #status="{ row }">
      <StatusPill
        size="sm"
        :tone="STATUS_TONES[row.status as ConversationStatus]"
        :label="statusWord(row.status)"
      />
      <StatusPill
        v-if="row.blocked"
        size="sm"
        tone="danger"
        :data-testid="`${hook}-blocked`"
        :label="$t('chat.conversations.blocked')"
      />
    </template>
    <template #empty>
      <EmptyState
        :data-testid="`${hook}-empty`"
        icon="ion:chatbubbles-outline"
        :heading="table.filtered.value ? $t('chat.conversations.noResults') : $t('chat.conversations.empty')"
      />
    </template>
  </DataTable>
</template>
