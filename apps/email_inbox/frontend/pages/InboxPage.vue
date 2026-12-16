<script setup lang="ts">
// Email inbox › Inbox: opening it asks the Hub to read the person's accounts now; their accounts beside the
// conversations of the chosen one (or all) and view; a conversation, or «Write an email», opens in the page beside the
// list (or on the whole page), kept in the address so a link opens it; leaving what is being written asks first; with no
// account, why and what to do.
import { useCommand, useLive } from '@erplora/ui/sdk';
import { AppPage, useSession, useUnsavedScreen } from '@erplora/ui/shell';
import { computed, onMounted, ref, watch } from 'vue';

import { useAppTabs } from '../../../../base/frontend/lib/app-tabs';
import { useUnsavedChanges } from '../../../../base/frontend/lib/unsaved-changes';
import { useBusinessZone } from '../../../../base/frontend/lib/zone';
import AccountColumn from '../components/AccountColumn.vue';
import ComposePane from '../components/ComposePane.vue';
import ConnectAccountModal from '../components/ConnectAccountModal.vue';
import ConversationPane from '../components/ConversationPane.vue';
import ConversationTable from '../components/ConversationTable.vue';
import FilterChips from '../components/FilterChips.vue';
import InboxEmpty from '../components/InboxEmpty.vue';
import InboxLayout from '../components/InboxLayout.vue';
import InboxNotices, { blockingError } from '../components/InboxNotices.vue';
import ViewSwitch from '../components/ViewSwitch.vue';
import { useConnectedCount } from '../composables/useConnectedCount';
import { useInboxFilters } from '../composables/useInboxFilters';
import { useInboxList } from '../composables/useInboxList';
import { useInboxPane } from '../composables/useInboxPane';
import { useOpenerFocus } from '../composables/useOpenerFocus';
import { useT } from '../../../../base/frontend/lib/translate';
import type { ConversationOut } from '../operations/conversations';

const tabs = useAppTabs('email_inbox');
const t = useT();
const session = useSession();
const zone = useBusinessZone();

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

const panes = useInboxPane();
/** What is open: the new email only for whoever may answer. */
const pane = computed(() => (panes.pane.value?.kind === 'compose' && !session.can('email_inbox.reply') ? null : panes.pane.value));
const connecting = ref(false);
const focus = useOpenerFocus(() => pane.value !== null);

/** What is open holds what the person is writing: leaving it, or the screen, asks first. */
const holding = ref(false);
/** What is open is sending: it stays until the Hub takes it or refuses it. */
const sending = ref(false);
useUnsavedScreen(holding);
const mayLeave = useUnsavedChanges('email-inbox-layout', holding, () => t('email_inbox.unsent'));
watch(
  () => JSON.stringify(pane.value),
  () => {
    holding.value = false;
    sending.value = false;
  },
);

async function leaveThen(step: () => Promise<void>): Promise<void> {
  if (sending.value || !(await mayLeave())) return;
  holding.value = false;
  await step();
}

function openConversation(row: ConversationOut): void {
  if (pane.value?.kind === 'conversation' && pane.value.id === row.id) return;
  const by = focus.focused();
  void leaveThen(async () => {
    focus.remember(by);
    await panes.openConversation(row.id);
  });
}

function compose(): void {
  if (pane.value?.kind === 'compose') return;
  const by = focus.focused();
  void leaveThen(async () => {
    focus.remember(by);
    await panes.compose();
  });
}

function opened(conversationId: string): void {
  holding.value = false;
  void panes.openConversation(conversationId);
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
    <InboxLayout
      v-else-if="!blocked"
      :open="pane !== null"
    >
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
        :current="pane?.kind === 'conversation' ? pane.id : null"
        @open="openConversation"
        @compose="compose"
        @filters-change="(applied) => (filtering.filters.value = applied)"
        @page-change="windows.goToPage"
        @page-size-change="windows.setPageSize"
        @load-more="windows.loadMore"
        @retry="retry"
      />
      <template #pane="{ wide }">
        <ConversationPane
          v-if="pane?.kind === 'conversation'"
          :key="pane.id"
          :conversation-id="pane.id"
          :zone="zone"
          :wide="wide"
          @close="leaveThen(panes.close)"
          @dirty="(now) => (holding = now)"
          @sending="(now) => (sending = now)"
        />
        <ComposePane
          v-else-if="pane?.kind === 'compose'"
          :accounts="accounts ?? []"
          :account-id="accountId"
          :wide="wide"
          @close="leaveThen(panes.close)"
          @sent="opened"
          @dirty="(now) => (holding = now)"
          @sending="(now) => (sending = now)"
        />
      </template>
    </InboxLayout>
    <ConnectAccountModal
      :is-open="connecting"
      @close="connecting = false"
    />
  </AppPage>
</template>
