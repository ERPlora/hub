<script setup lang="ts">
// Email inbox › Inbox: opening it asks the Hub to read the person's accounts now; their accounts beside the
// conversations of the chosen one (or all) and view; a conversation opens in its window above the list, kept in the
// address (`?conversation=`) so a link opens it; «Write an email»; with no account, why and what to do.
import { useCommand, useLive } from '@erplora/ui/sdk';
import { AppPage, useSession } from '@erplora/ui/shell';
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import { useAppTabs } from '../../../../base/frontend/lib/app-tabs';
import { useBusinessZone } from '../../../../base/frontend/lib/zone';
import AccountColumn from '../components/AccountColumn.vue';
import ComposeModal from '../components/ComposeModal.vue';
import ConnectAccountModal from '../components/ConnectAccountModal.vue';
import ConversationTable from '../components/ConversationTable.vue';
import ConversationWindow from '../components/ConversationWindow.vue';
import FilterChips from '../components/FilterChips.vue';
import InboxEmpty from '../components/InboxEmpty.vue';
import InboxLayout from '../components/InboxLayout.vue';
import InboxNotices, { blockingError } from '../components/InboxNotices.vue';
import ViewSwitch from '../components/ViewSwitch.vue';
import { useConnectedCount } from '../composables/useConnectedCount';
import { useInboxFilters } from '../composables/useInboxFilters';
import { useInboxList } from '../composables/useInboxList';
import { useT } from '../../../../base/frontend/lib/translate';
import type { ConversationOut } from '../operations/conversations';

const tabs = useAppTabs('email_inbox');
const t = useT();
const session = useSession();
const zone = useBusinessZone();
const route = useRoute();
const router = useRouter();

const { data: accountList, status: accountsStatus, error: accountsError } = useLive('email_inbox.account.list', {});
const accounts = computed(() => accountList.value?.rows);
const { accountId, view, search, order, filters, windows, filtered, unread, query, data, status, error, refresh: retry } = useInboxList();
const filtering = useInboxFilters(() => accountId.value, () => accounts.value ?? []);
watch(filtering.query, (now) => (filters.value = now), { immediate: true });
// An account taken away (disconnected, or no longer the person's) leaves «All» chosen, not an empty list.
watch(accounts, (rows) => {
  if (rows && accountId.value && !rows.some((row) => row.id === accountId.value)) accountId.value = '';
});
const { chips, fields: filterFields } = filtering;

const blocked = computed(() => blockingError(error.value ?? accountsError.value));
const noAccounts = computed(() => accounts.value?.length === 0);
const connected = useConnectedCount(() => noAccounts.value && session.can('email_inbox.configure'));
const emptyReason = computed(() => (connected.value ? 'no_access' : 'none'));
const listError = computed(() => (status.value === 'error' && !blocked.value ? t('email_inbox.inbox.loadError') : undefined));

const reading = useCommand('email_inbox.account.refresh');
// Reading now is only a head start: each account is read on its own rhythm anyway, so a refusal here says nothing.
onMounted(() => void reading.run({}).catch(() => undefined));

const openId = computed(() => (typeof route.query.conversation === 'string' ? route.query.conversation : ''));
const composing = ref(false);
const connecting = ref(false);

function openConversation(id: string): void {
  void router.replace({ query: { ...route.query, conversation: id } });
}

function close(): void {
  const rest = { ...route.query };
  delete rest.conversation;
  void router.replace({ query: rest });
}
</script>

<template>
  <AppPage
    :title="$t('email_inbox.title')"
    content-layout="fill"
    :tabs="tabs"
    :tabs-label="$t('email_inbox.tabs.label')"
  >
    <InboxNotices
      :status="status"
      :error="error ?? accountsError"
      :accounts="accounts ?? []"
    />
    <InboxEmpty
      v-if="noAccounts && !blocked"
      :reason="emptyReason"
      @connect="connecting = true"
    />
    <InboxLayout v-else-if="!blocked">
      <template #accounts>
        <AccountColumn
          v-model:selected="accountId"
          :accounts="accounts"
          :loading="accountsStatus === 'loading'"
          @connect="connecting = true"
        />
      </template>
      <ViewSwitch
        v-model:view="view"
        :important="unread.important"
        :other="unread.other"
      />
      <FilterChips
        :chips="chips"
        @remove="filtering.remove"
        @clear="filtering.clear"
      />
      <ConversationTable
        v-model:search="search"
        v-model:order="order"
        :query="query"
        :rows="data?.rows ?? []"
        :total="data?.total ?? 0"
        :loading="status === 'loading'"
        :error="listError"
        :page="windows.page.value"
        :page-size="windows.pageSize.value"
        :show-account="accountId === ''"
        :filtered="filtered"
        :zone="zone"
        :filters="filtering.filters.value"
        :filter-fields="filterFields"
        @open="(row: ConversationOut) => openConversation(row.id)"
        @compose="composing = true"
        @filters-change="(applied) => (filtering.filters.value = applied)"
        @page-change="windows.goToPage"
        @page-size-change="windows.setPageSize"
        @load-more="windows.loadMore"
        @retry="retry"
      />
    </InboxLayout>
    <!-- A place of its own: Ionic moves a presented window out of its place, so nothing is mounted before one. -->
    <div data-testid="email-inbox-window-slot">
      <ConversationWindow
        v-if="openId && !blocked"
        :conversation-id="openId"
        :zone="zone"
        @close="close"
      />
    </div>
    <ComposeModal
      v-model:open="composing"
      :accounts="accounts ?? []"
      :account-id="accountId"
      @sent="openConversation"
    />
    <ConnectAccountModal
      :is-open="connecting"
      @close="connecting = false"
    />
  </AppPage>
</template>
