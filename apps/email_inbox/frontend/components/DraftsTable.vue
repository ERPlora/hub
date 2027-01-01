<script setup lang="ts">
// «Drafts» and «Scheduled»: the person's own drafts (the latest first: To with the subject and the start of the text
// under it, the account and when it was saved) or scheduled emails (the one that leaves first at the top: when it leaves,
// or «Not sent»), in one server-side table on the business clock, searched and downloaded; a tap opens one. The subject
// shares the room of To, as the inbox puts it under the contact: in a column of its own, a long address left it a few
// letters on a tablet. A scheduled email
// is sent now (or retried), moved to another time or cancelled from its row; one not sent whose author is gone or lost
// the account is taken.
import {
  type DataTableAction,
  type DataTableColumn,
  type DataTableFilterField,
  DataTable,
  EmptyState,
  formatDateTime,
  SendLaterDialog,
  StatusPill,
  useLiveList,
  useTablePages,
} from '@erplora/ui/components';
import { computed, ref, shallowRef, watch } from 'vue';

import { listLink } from '../../../../base/frontend/lib/list-link';
import { useLocale, useT } from '../../../../base/frontend/lib/translate';
import { useScheduledSend } from '../composables/useScheduledSend';
import { listTime } from '../lib/time';
import type { DraftRowOut } from '../operations/drafts';
import { readFailed } from '../../../../base/frontend/lib/live-read';

const props = withDefaults(defineProps<{ zone: string | undefined; folder?: 'drafts' | 'scheduled' }>(), { folder: 'drafts' });
const emit = defineEmits<{ open: [row: DraftRowOut] }>();

const t = useT();
const locale = useLocale();
const later = props.folder === 'scheduled';
const scheduling = useScheduledSend(() => props.zone);
const search = ref('');
const windows = useTablePages();
const query = computed(() => ({ ...(later ? { scheduled: true } : {}), ...(search.value.trim() ? { search: search.value.trim().slice(0, 120) } : {}) }));
watch(query, () => windows.goToPage(0), { deep: true });
const tableLink = listLink('email_inbox.draft.list', () => query.value);
/** «Scheduled» is a folder, picked outside the table. */
const screenFilters = computed<DataTableFilterField[]>(() => [
  { key: 'scheduled', type: 'select', label: t('email_inbox.views.label'), options: [{ value: 'true', label: t('email_inbox.scheduled.title') }] },
]);
const live = useLiveList('email_inbox.draft.list', () => query.value, () => windows.windows.value);

/** The scheduled email whose time is being changed, while «Send later» is open. */
const moving = shallowRef<DraftRowOut | null>(null);
const picking = ref(false);
const openedAt = ref(new Date());

const localPart = (address: string) => address.slice(0, address.lastIndexOf('@') + 1) || address;
const saved = (value: unknown) => listTime(String(value), { locale: locale.value, yesterday: t('email_inbox.yesterday'), timeZone: props.zone });
const sends = (value: unknown) => formatDateTime(String(value), locale.value, { timeZone: props.zone });
const failed = (row: DraftRowOut) => row.status === 'failed';
const theirs = (row: DraftRowOut) => !row.mine;

const words = computed(() =>
  later
    ? {
        to: t('email_inbox.scheduled.columns.to'),
        subject: t('email_inbox.scheduled.columns.subject'),
        account: t('email_inbox.scheduled.columns.account'),
        entity: { one: t('email_inbox.scheduled.entity.one'), many: t('email_inbox.scheduled.entity.many') },
        search: t('email_inbox.scheduled.search'),
        loadError: t('email_inbox.scheduled.loadError'),
        empty: t('email_inbox.scheduled.empty'),
        noResults: t('email_inbox.scheduled.noResults'),
      }
    : {
        to: t('email_inbox.drafts.columns.to'),
        subject: t('email_inbox.drafts.columns.subject'),
        account: t('email_inbox.drafts.columns.account'),
        entity: { one: t('email_inbox.drafts.entity.one'), many: t('email_inbox.drafts.entity.many') },
        search: t('email_inbox.drafts.search'),
        loadError: t('email_inbox.drafts.loadError'),
        empty: t('email_inbox.drafts.empty'),
        noResults: t('email_inbox.drafts.noResults'),
      },
);

const actions = computed<DataTableAction<DraftRowOut>[]>(() =>
  later
    ? [
        { id: 'send-now', label: t('email_inbox.scheduled.sendNow'), icon: 'ion:send', hidden: (row) => failed(row) || theirs(row) },
        {
          id: 'retry',
          label: t('email_inbox.scheduled.retry'),
          icon: 'ion:refresh-outline',
          showLabel: true,
          hidden: (row) => !failed(row) || theirs(row),
        },
        {
          id: 'take',
          label: t('email_inbox.scheduled.take'),
          icon: 'ion:person-add-outline',
          showLabel: true,
          hidden: (row) => !theirs(row),
        },
        {
          id: 'reschedule',
          label: t('email_inbox.scheduled.reschedule'),
          icon: 'ion:time-outline',
          disabled: () => !props.zone,
          hidden: theirs,
        },
        { id: 'cancel', label: t('email_inbox.scheduled.cancel'), icon: 'ion:close-circle-outline', menuOnly: true, hidden: theirs },
      ]
    : [{ id: 'open', label: t('email_inbox.inbox.open'), icon: 'ion:open-outline', pinned: true }],
);
const columns = computed<DataTableColumn<DraftRowOut>[]>(() => [
  { key: 'recipients', label: words.value.to, cell: 'to' },
  { key: 'subject', label: words.value.subject, exportOnly: true },
  { key: 'account_address', label: words.value.account, priority: later ? 5 : 4, format: (v) => localPart(String(v)) },
  ...(later
    ? [
        { key: 'send_at', label: t('email_inbox.scheduled.columns.sends'), priority: 2, align: 'right' as const, cell: 'sends' },
        {
          key: 'status',
          label: t('email_inbox.scheduled.columns.status'),
          exportOnly: true,
          exportOptions: [
            { value: 'scheduled', label: t('email_inbox.scheduled.scheduled') },
            { value: 'failed', label: t('email_inbox.scheduled.notSent') },
          ],
        },
      ]
    : [{ key: 'saved_at', label: t('email_inbox.drafts.columns.saved'), priority: 3, align: 'right' as const, format: saved }]),
]);
const error = computed(() => (readFailed(live.status.value, live.error.value, live.data.value !== undefined) ? words.value.loadError : undefined));

function act(id: string, row: DraftRowOut): void {
  if (id === 'open') emit('open', row);
  else if (id === 'send-now' || id === 'retry') void scheduling.sendNow(row);
  else if (id === 'cancel') void scheduling.cancel(row, () => undefined);
  else if (id === 'take') void scheduling.take(row);
  else if (id === 'reschedule') {
    moving.value = row;
    openedAt.value = new Date();
    picking.value = true;
  }
}

function moveTo(at: string): void {
  if (moving.value) void scheduling.reschedule(moving.value, at);
}
</script>

<template>
  <DataTable
    :testid="later ? 'email-inbox-scheduled-list' : 'email-inbox-drafts'"
    fill
    server-side
    :table="tableLink"
    :screen-filters="screenFilters"
    searchable
    :column-picker="false"
    :page-size-chooser="false"
    row-clickable
    :search="search"
    :rows="[...(live.data.value?.rows ?? [])]"
    :total="live.data.value?.total ?? 0"
    :page="windows.page.value"
    :page-size="windows.pageSize.value"
    :entity-label="words.entity"
    :loading="live.pending.value"
    :error="error"
    :search-placeholder="words.search"
    :labels="{ loadError: words.loadError, retry: t('email_inbox.retry') }"
    :actions="actions"
    :columns="columns"
    :route-query="folder"
    @update:search="(value: string) => (search = value)"
    @page-change="windows.goToPage"
    @load-more="windows.loadMore"
    @retry="live.refresh"
    @row-click="(row: DraftRowOut) => emit('open', row)"
    @action="(event) => act(event.actionId, event.row)"
  >
    <template #to="{ row }">
      <span class="ei-draft">
        <span
          class="ei-draft__to"
          data-testid="email-inbox-draft-to"
        >{{ row.recipients }}</span>
        <span
          v-if="row.subject"
          class="ei-draft__subject"
          data-testid="email-inbox-draft-subject"
        >{{ row.subject }}</span>
        <small
          v-if="row.preview"
          class="ei-draft__preview"
          data-testid="email-inbox-draft-preview"
          :title="row.preview"
        >{{ row.preview }}</small>
      </span>
    </template>
    <template #sends="{ row }">
      <span data-testid="email-inbox-scheduled-row-sends">
        <StatusPill
          v-if="failed(row)"
          size="sm"
          tone="danger"
          :label="t('email_inbox.scheduled.notSent')"
        />
        <template v-else>{{ sends(row.send_at) }}</template>
      </span>
    </template>
    <template #empty>
      <EmptyState
        :data-testid="later ? 'email-inbox-scheduled-empty' : 'email-inbox-drafts-empty'"
        :icon="later ? 'time-outline' : 'document-text-outline'"
        :heading="search.trim() ? words.noResults : words.empty"
      />
    </template>
  </DataTable>
  <SendLaterDialog
    v-if="later"
    v-model:open="picking"
    :time-zone="zone ?? 'UTC'"
    :now="openedAt"
    testid="email-inbox-scheduled-later"
    @schedule="moveTo"
  />
</template>

<style scoped>
.ei-draft {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.ei-draft__to {
  font-weight: 600;
  overflow-wrap: break-word;
}
.ei-draft__subject,
.ei-draft__preview {
  font-size: 0.875rem;
}
.ei-draft__subject {
  font-weight: 600;
  overflow-wrap: break-word;
}
.ei-draft__preview {
  overflow: hidden;
  color: var(--ep-text-muted);
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
