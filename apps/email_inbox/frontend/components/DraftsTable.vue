<script setup lang="ts">
// «Drafts»: the person's own drafts in one server-side table, the latest first: To, the subject with the start of the
// text, the account and when it was saved (on the business clock), searched; a tap (or «Open») opens it.
import { type DataTableAction, type DataTableColumn, DataTable, EmptyState } from '@erplora/ui/components';
import { computed, ref, watch } from 'vue';

import { useLocale, useT } from '../../../../base/frontend/lib/translate';
import { useListWindows } from '../composables/useListWindows';
import { useLiveList } from '../composables/useLiveList';
import { listTime } from '../lib/time';
import type { DraftRowOut } from '../operations/drafts';

const props = defineProps<{ zone: string | undefined }>();
const emit = defineEmits<{ open: [row: DraftRowOut] }>();

const t = useT();
const locale = useLocale();
const search = ref('');
const windows = useListWindows();
const query = computed(() => (search.value.trim() ? { search: search.value.trim().slice(0, 120) } : {}));
watch(query, () => windows.restart(), { deep: true });
const live = useLiveList('email_inbox.draft.list', () => query.value, () => windows.windows.value);
windows.followResult(live.data);

const recipients = (row: DraftRowOut) => (row.to ?? []).map((one) => one.name || one.address).join(', ');
const localPart = (address: string) => address.slice(0, address.lastIndexOf('@') + 1) || address;
const when = (value: unknown) => listTime(String(value), { locale: locale.value, yesterday: t('email_inbox.yesterday'), timeZone: props.zone });

const actions = computed<DataTableAction<DraftRowOut>[]>(() => [
  { id: 'open', label: t('email_inbox.inbox.open'), icon: 'ion:open-outline', pinned: true },
]);
const columns = computed<DataTableColumn<DraftRowOut>[]>(() => [
  { key: 'to', label: t('email_inbox.drafts.columns.to'), cell: 'to', format: (_v, row) => recipients(row) },
  { key: 'subject', label: t('email_inbox.drafts.columns.subject'), priority: 2, cell: 'subject' },
  { key: 'account_address', label: t('email_inbox.drafts.columns.account'), priority: 4, format: (v) => localPart(String(v)) },
  { key: 'saved_at', label: t('email_inbox.drafts.columns.saved'), priority: 3, align: 'right', format: when },
]);
const error = computed(() => (live.status.value === 'error' ? t('email_inbox.drafts.loadError') : undefined));
</script>

<template>
  <DataTable
    testid="email-inbox-drafts"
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
    :entity-label="{ one: t('email_inbox.drafts.entity.one'), many: t('email_inbox.drafts.entity.many') }"
    :loading="live.status.value === 'loading'"
    :error="error"
    :search-placeholder="t('email_inbox.drafts.search')"
    :labels="{ loadError: t('email_inbox.drafts.loadError'), retry: t('email_inbox.retry') }"
    :actions="actions"
    :columns="columns"
    route-query="drafts"
    @update:search="(value: string) => (search = value)"
    @page-change="windows.goToPage"
    @load-more="windows.loadMore"
    @retry="live.refresh"
    @row-click="(row: DraftRowOut) => emit('open', row)"
    @action="(event) => event.actionId === 'open' && emit('open', event.row)"
  >
    <template #to="{ row }">
      <span
        class="ei-draft-to"
        data-testid="email-inbox-draft-to"
      >{{ recipients(row) }}</span>
    </template>
    <template #subject="{ row }">
      <span
        class="ei-draft-subject"
        data-testid="email-inbox-draft-subject"
      ><strong>{{ row.subject }}</strong><template v-if="row.preview"> — {{ row.preview }}</template></span>
    </template>
    <template #empty>
      <EmptyState
        data-testid="email-inbox-drafts-empty"
        icon="document-text-outline"
        :heading="search.trim() ? t('email_inbox.drafts.noResults') : t('email_inbox.drafts.empty')"
      />
    </template>
  </DataTable>
</template>

<style scoped>
.ei-draft-to {
  font-weight: 600;
}
.ei-draft-subject {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
