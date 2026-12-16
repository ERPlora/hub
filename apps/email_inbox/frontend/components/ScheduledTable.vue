<script setup lang="ts">
// «Scheduled»: the person's scheduled emails in one server-side table, the one that leaves first at the top: To, the
// subject with the start of the text, the account and when it leaves on the business clock (or «Not sent»), searched
// and downloaded; each row sends now (or retries), changes its time or cancels the send; a tap opens it.
import {
  type DataTableAction,
  type DataTableColumn,
  DataTable,
  EmptyState,
  formatDateTime,
  SendLaterDialog,
  StatusPill,
} from '@erplora/ui/components';
import { computed, ref, shallowRef, watch } from 'vue';

import { useLocale, useT } from '../../../../base/frontend/lib/translate';
import { useListWindows } from '../composables/useListWindows';
import { useLiveList } from '../composables/useLiveList';
import { useScheduledSend } from '../composables/useScheduledSend';
import type { DraftRowOut } from '../operations/drafts';

const props = defineProps<{ zone: string | undefined }>();
const emit = defineEmits<{ open: [row: DraftRowOut] }>();

const t = useT();
const locale = useLocale();
const scheduling = useScheduledSend(() => props.zone);
const search = ref('');
const windows = useListWindows();
const query = computed(() => ({ scheduled: true, ...(search.value.trim() ? { search: search.value.trim().slice(0, 120) } : {}) }));
watch(query, () => windows.restart(), { deep: true });
const live = useLiveList('email_inbox.draft.list', () => query.value, () => windows.windows.value);
windows.followResult(live.data);

/** The row whose time is being changed, while «Send later» is open. */
const moving = shallowRef<DraftRowOut | null>(null);
const picking = ref(false);
const openedAt = ref(new Date());

const localPart = (address: string) => address.slice(0, address.lastIndexOf('@') + 1) || address;
const sends = (value: unknown) => formatDateTime(String(value), locale.value, { timeZone: props.zone });
const failed = (row: DraftRowOut) => row.status === 'failed';

const actions = computed<DataTableAction<DraftRowOut>[]>(() => [
  { id: 'send-now', label: t('email_inbox.scheduled.sendNow'), icon: 'ion:send-outline', hidden: failed },
  { id: 'retry', label: t('email_inbox.scheduled.retry'), showLabel: true, hidden: (row) => !failed(row) },
  { id: 'reschedule', label: t('email_inbox.scheduled.reschedule'), icon: 'ion:time-outline', disabled: () => !props.zone },
  { id: 'cancel', label: t('email_inbox.scheduled.cancel'), icon: 'ion:close-circle-outline', menuOnly: true },
]);
const columns = computed<DataTableColumn<DraftRowOut>[]>(() => [
  { key: 'to', label: t('email_inbox.scheduled.columns.to'), cell: 'to', exportKey: 'recipients' },
  { key: 'subject', label: t('email_inbox.scheduled.columns.subject'), priority: 3, cell: 'subject' },
  { key: 'account_address', label: t('email_inbox.scheduled.columns.account'), priority: 5, format: (v) => localPart(String(v)) },
  { key: 'send_at', label: t('email_inbox.scheduled.columns.sends'), priority: 2, align: 'right', cell: 'sends' },
  {
    key: 'status',
    label: t('email_inbox.scheduled.columns.status'),
    exportOnly: true,
    exportOptions: [
      { value: 'scheduled', label: t('email_inbox.scheduled.scheduled') },
      { value: 'failed', label: t('email_inbox.scheduled.notSent') },
    ],
  },
]);
const error = computed(() => (live.status.value === 'error' ? t('email_inbox.scheduled.loadError') : undefined));

function act(id: string, row: DraftRowOut): void {
  if (id === 'send-now' || id === 'retry') void scheduling.sendNow(row);
  else if (id === 'cancel') void scheduling.cancel(row, () => undefined);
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
    testid="email-inbox-scheduled-list"
    fill
    server-side
    :list-query="{ operation: 'email_inbox.draft.list', params: { ...query } }"
    searchable
    :column-picker="false"
    :page-size-chooser="false"
    row-clickable
    :search="search"
    :rows="[...(live.data.value?.rows ?? [])]"
    :total="live.data.value?.total ?? 0"
    :page="windows.page.value"
    :page-size="windows.pageSize.value"
    :entity-label="{ one: t('email_inbox.scheduled.entity.one'), many: t('email_inbox.scheduled.entity.many') }"
    :loading="live.status.value === 'loading'"
    :error="error"
    :search-placeholder="t('email_inbox.scheduled.search')"
    :labels="{ loadError: t('email_inbox.scheduled.loadError'), retry: t('email_inbox.retry') }"
    :actions="actions"
    :columns="columns"
    route-query="scheduled"
    @update:search="(value: string) => (search = value)"
    @page-change="windows.goToPage"
    @load-more="windows.loadMore"
    @retry="live.refresh"
    @row-click="(row: DraftRowOut) => emit('open', row)"
    @action="(event) => act(event.actionId, event.row)"
  >
    <template #to="{ row }">
      <span
        class="ei-scheduled-to"
        data-testid="email-inbox-scheduled-row-to"
      >{{ row.recipients }}</span>
    </template>
    <template #subject="{ row }">
      <span
        class="ei-scheduled-subject"
        data-testid="email-inbox-scheduled-row-subject"
      ><strong>{{ row.subject }}</strong><template v-if="row.preview"> — {{ row.preview }}</template></span>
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
        data-testid="email-inbox-scheduled-empty"
        icon="time-outline"
        :heading="search.trim() ? t('email_inbox.scheduled.noResults') : t('email_inbox.scheduled.empty')"
      />
    </template>
  </DataTable>
  <SendLaterDialog
    v-model:open="picking"
    :time-zone="zone ?? 'UTC'"
    :now="openedAt"
    testid="email-inbox-scheduled-later"
    @schedule="moveTo"
  />
</template>

<style scoped>
.ei-scheduled-subject {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
