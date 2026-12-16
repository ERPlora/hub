<script setup lang="ts">
// The conversations of the chosen account and view in a server-side DataTable: the contact with the subject and the
// start of the text under it (the table cannot move a column under the name as it narrows, and the subject is what
// tells conversations apart), account (only in «All»), assigned to, status and when the last email came (on the
// business clock), with its attachments and its unread emails; the order beside the search; «Write an email» for
// whoever may answer.
import {
  type DataTableAction,
  type DataTableColumn,
  type DataTableFilterField,
  type DataTableFilters,
  type DataTablePrimaryAction,
  DataTable,
  EmptyState,
  StatusPill,
  UserAvatar,
} from '@erplora/ui/components';
import { HubIcon, useSession } from '@erplora/ui/shell';
import { IonSelect, IonSelectOption } from '@ionic/vue';
import { computed } from 'vue';

import { useLocale, useT } from '../../../../base/frontend/lib/translate';
import { listTime } from '../lib/time';
import type { ConversationListIn, ConversationOut, ListOrder } from '../operations/conversations';

const props = defineProps<{
  rows: readonly ConversationOut[];
  total: number;
  loading: boolean;
  error?: string;
  page: number;
  pageSize: number;
  /** In «All», each row names its account. */
  showAccount: boolean;
  /** A search or a filter narrows the list: an empty one says «No results». */
  filtered: boolean;
  search: string;
  order: ListOrder;
  /** What the inbox asks its list for, without the page: what the table's «Download» and «Analyze» read. */
  query: ConversationListIn;
  filters: DataTableFilters;
  filterFields: DataTableFilterField[];
  /** The business's time zone. */
  zone: string | undefined;
  /** The conversation open beside the list: its row is marked. */
  current?: string | null;
}>();
const emit = defineEmits<{
  open: [row: ConversationOut];
  compose: [];
  pageChange: [page: number];
  pageSizeChange: [size: number];
  loadMore: [];
  retry: [];
  'update:search': [value: string];
  'update:order': [value: ListOrder];
  filtersChange: [filters: DataTableFilters];
}>();

const STATUS_TONES = { open: 'success', pending: 'warning', closed: 'neutral' } as const;

const t = useT();
const locale = useLocale();
const session = useSession();

const primaryAction = computed<DataTablePrimaryAction | undefined>(() =>
  session.can('email_inbox.reply') ? { label: t('email_inbox.inbox.compose'), icon: 'ion:create-outline' } : undefined,
);

const actions = computed<DataTableAction<ConversationOut>[]>(() => [
  { id: 'open', label: t('email_inbox.inbox.open'), icon: 'ion:open-outline', pinned: true },
]);

const localPart = (address: string) => address.slice(0, address.lastIndexOf('@') + 1) || address;
const when = (value: string | null) => listTime(value, { locale: locale.value, yesterday: t('email_inbox.yesterday'), timeZone: props.zone });

const columns = computed<DataTableColumn<ConversationOut>[]>(() => [
  { key: 'display_name', label: t('email_inbox.inbox.columns.contact'), cell: 'contact' },
  // Painted under the contact; its own column only in the file «Download» writes.
  { key: 'subject', label: t('email_inbox.inbox.columns.subject'), exportOnly: true },
  ...(props.showAccount
    ? [{ key: 'account_address', label: t('email_inbox.inbox.columns.account'), priority: 6, cell: 'account', format: (v: unknown) => localPart(String(v)) }]
    : []),
  {
    key: 'assigned_to_name',
    label: t('email_inbox.inbox.columns.assigned'),
    priority: 5,
    cell: 'assignee',
    format: (v) => String(v || t('email_inbox.inbox.unassigned')),
    exportOptions: [{ value: '', label: t('email_inbox.inbox.unassigned') }],
  },
  {
    key: 'status',
    label: t('email_inbox.inbox.columns.status'),
    priority: 3,
    cell: 'status',
    format: (v) => t(`email_inbox.status.${String(v)}`),
    exportOptions: Object.keys(STATUS_TONES).map((value) => ({ value, label: t(`email_inbox.status.${value}`) })),
  },
  {
    key: 'last_message_at',
    label: t('email_inbox.inbox.columns.lastMessage'),
    priority: 2,
    align: 'right',
    cell: 'when',
    // The attachments' clip, the time and the unread count, side by side.
    minWidth: '7rem',
    format: (v) => when(v as string | null),
  },
]);

/** «Draft» on the person's own reply being written, «Draft by Marta» on somebody else's. */
function draftMark(row: ConversationOut): string {
  return row.draft_author_id === session.user.value?.id
    ? t('email_inbox.inbox.draft')
    : t('email_inbox.inbox.draftBy', { name: row.draft_author_name ?? '' });
}

function chooseOrder(value: unknown): void {
  if ((value === 'newest' || value === 'oldest') && value !== props.order) emit('update:order', value);
}
</script>

<template>
  <DataTable
    testid="email-inbox"
    fill
    server-side
    :list-query="{ operation: 'email_inbox.conversation.list', params: { ...query } }"
    searchable
    :column-picker="false"
    :page-size-chooser="false"
    row-clickable
    :search="search"
    :filters="filters"
    :filter-fields="filterFields"
    :rows="[...rows]"
    :total="total"
    :page="page"
    :page-size="pageSize"
    :entity-label="{ one: t('email_inbox.inbox.entity.one'), many: t('email_inbox.inbox.entity.many') }"
    :loading="loading"
    :error="error"
    :search-placeholder="t('email_inbox.inbox.search')"
    :labels="{ loadError: t('email_inbox.inbox.loadError'), retry: t('email_inbox.retry') }"
    :actions="actions"
    :columns="columns"
    :primary-action="primaryAction"
    :current="current ?? null"
    route-query
    @update:search="(value: string) => emit('update:search', value)"
    @filters-change="(applied: DataTableFilters) => emit('filtersChange', applied)"
    @page-change="(page: number) => emit('pageChange', page)"
    @page-size-change="(size: number) => emit('pageSizeChange', size)"
    @load-more="emit('loadMore')"
    @retry="emit('retry')"
    @row-click="(row: ConversationOut) => emit('open', row)"
    @action="(event) => event.actionId === 'open' && emit('open', event.row)"
    @primary-action="emit('compose')"
  >
    <template #filters>
      <ion-select
        class="ei-order"
        interface="popover"
        data-testid="email-inbox-order"
        :aria-label="t('email_inbox.inbox.order.label')"
        :value="order"
        @ion-change="chooseOrder($event.detail.value)"
      >
        <ion-select-option value="newest">
          {{ t('email_inbox.inbox.order.newest') }}
        </ion-select-option>
        <ion-select-option value="oldest">
          {{ t('email_inbox.inbox.order.oldest') }}
        </ion-select-option>
      </ion-select>
    </template>
    <template #contact="{ row }">
      <span
        class="ei-contact"
        :class="{ 'ei-contact--unread': row.unread_count > 0 }"
        data-testid="email-inbox-contact"
      >
        <span class="ei-contact__line">
          <span
            v-if="row.unread_count > 0"
            class="ei-contact__dot"
            aria-hidden="true"
          />
          <span class="ei-contact__name">{{ row.display_name }}</span>
          <span
            v-if="row.channel === 'chat'"
            class="ei-contact__chat"
            data-testid="email-inbox-chat-mark"
          ><HubIcon name="ion:chatbubbles-outline" />{{ t('email_inbox.inbox.chatMark') }}</span>
        </span>
        <small
          class="ei-summary"
          :class="{ 'ei-summary--unread': row.unread_count > 0 }"
          data-testid="email-inbox-summary"
        >
          <template v-if="row.draft_author_id">
            <span
              class="ei-summary__draft"
              data-testid="email-inbox-draft-mark"
            >{{ draftMark(row) }}</span> ·
          </template>
          <strong class="ei-summary__subject">{{ row.subject }}</strong>
          <span
            v-if="row.last_message_preview"
            class="ei-summary__preview"
          > — {{ row.last_message_preview }}</span>
        </small>
      </span>
    </template>
    <template #account="{ row }">
      <span class="ei-account">
        <HubIcon :name="row.channel === 'chat' ? 'ion:chatbubbles-outline' : 'ion:mail-outline'" />{{ localPart(row.account_address) }}
      </span>
    </template>
    <template #assignee="{ row }">
      <span
        class="ei-assignee"
        data-testid="email-inbox-assignee"
      >
        <UserAvatar
          v-if="row.assigned_to_name"
          size="sm"
          decorative
          :name="row.assigned_to_name"
        />
        <span :class="{ 'ei-assignee--nobody': !row.assigned_to_name }">{{ row.assigned_to_name || t('email_inbox.inbox.unassigned') }}</span>
      </span>
    </template>
    <template #status="{ row }">
      <StatusPill
        size="sm"
        data-testid="email-inbox-status"
        :tone="STATUS_TONES[row.status as keyof typeof STATUS_TONES]"
        :label="t(`email_inbox.status.${row.status}`)"
      />
    </template>
    <template #when="{ row }">
      <span
        class="ei-when"
        :class="{ 'ei-when--unread': row.unread_count > 0 }"
        data-testid="email-inbox-when"
      >
        <HubIcon
          v-if="row.has_attachments"
          name="ion:attach-outline"
          data-testid="email-inbox-attachments"
          :label="t('email_inbox.inbox.attachments')"
          :aria-label="t('email_inbox.inbox.attachments')"
        />
        <span>{{ when(row.last_message_at) }}</span>
        <span
          v-if="row.unread_count > 0"
          class="ei-when__unread"
          data-testid="email-inbox-unread"
          :aria-label="t('email_inbox.inbox.unread')"
        >{{ row.unread_count }}</span>
      </span>
    </template>
    <template #empty>
      <EmptyState
        data-testid="email-inbox-empty"
        icon="mail-outline"
        :heading="filtered ? t('email_inbox.inbox.noResults') : t('email_inbox.inbox.empty')"
      />
    </template>
  </DataTable>
</template>

<style scoped>
.ei-summary__draft {
  color: var(--ep-warning-text);
  font-weight: 700;
}
.ei-contact__line,
.ei-assignee,
.ei-account,
.ei-when {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.ei-contact {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.ei-contact__name {
  min-width: 0;
  overflow-wrap: break-word;
}
.ei-contact--unread {
  font-weight: 700;
}
.ei-contact__dot {
  flex: none;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--ion-color-primary);
}
.ei-contact__chat {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 0 8px;
  border-radius: var(--ep-radius-pill);
  background: var(--ep-primary-tint);
  color: var(--ep-primary-text);
  font-size: 0.75rem;
  font-weight: 600;
}
.ei-summary {
  display: block;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 0.875rem;
  font-weight: 400;
}
.ei-summary__subject {
  font-weight: 600;
}
.ei-summary--unread .ei-summary__subject {
  font-weight: 700;
}
.ei-summary__preview,
.ei-account,
.ei-assignee--nobody {
  color: var(--ep-text-muted);
}
.ei-when {
  justify-content: flex-end;
  color: var(--ep-text-muted);
  font-size: 0.8125rem;
}
.ei-when--unread {
  color: var(--ion-text-color);
  font-weight: 700;
}
.ei-when__unread {
  min-width: 1.25rem;
  padding: 0 5px;
  border-radius: 4px;
  background: var(--ion-color-primary);
  color: var(--ion-color-primary-contrast);
  font-size: 0.75rem;
  line-height: 1.25rem;
  text-align: center;
}
</style>
