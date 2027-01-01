<script setup lang="ts">
// Email inbox › Inbox: opening it asks the Hub to read the person's accounts now; their accounts beside the
// conversations of the chosen one (or all) and view, or the person's drafts or scheduled emails; a conversation, or
// «Write an email», opens in the page beside the list (or on the whole page), kept in the address so a link opens it;
// what is sent says «Sent» with «Undo» for a few seconds, and what is scheduled says when it leaves, with «Undo»; what
// is written is kept as a draft first, and only a note half written (or a draft that could not be kept) asks before
// leaving; with no account, why and what to do, and a link to a conversation out of reach says so on the whole page.
// While a composer is open, the assistant beside it writes in it.
import { useCommand, useLive } from '@erplora/ui/sdk';
import { AppPage, useSession, useUnsavedScreen } from '@erplora/ui/shell';
import { onIonViewDidLeave } from '@ionic/vue';
import { computed, onMounted, ref, useTemplateRef, watch } from 'vue';

import { useAppTabs } from '../../../../base/frontend/lib/app-tabs';
import { useUnsavedChanges } from '../../../../base/frontend/lib/unsaved-changes';
import { useBusinessZone } from '../../../../base/frontend/lib/zone';
import AccountColumn from '../components/AccountColumn.vue';
import ComposePane from '../components/ComposePane.vue';
import ConnectAccountModal from '../components/ConnectAccountModal.vue';
import ConversationPane from '../components/ConversationPane.vue';
import ConversationTable from '../components/ConversationTable.vue';
import DraftsTable from '../components/DraftsTable.vue';
import FilterChips from '../components/FilterChips.vue';
import InboxEmpty from '../components/InboxEmpty.vue';
import InboxLayout from '../components/InboxLayout.vue';
import InboxNotices, { blockingError } from '../components/InboxNotices.vue';
import ViewSwitch from '../components/ViewSwitch.vue';
import { useFolders } from '../composables/useFolders';
import { useInboxAssistant } from '../composables/useInboxAssistant';
import { useInboxFilters } from '../composables/useInboxFilters';
import { useInboxList } from '../composables/useInboxList';
import { useInboxPane } from '../composables/useInboxPane';
import { useOpenerFocus } from '../composables/useOpenerFocus';
import { useScheduledSend } from '../composables/useScheduledSend';
import { useUndoSend } from '../composables/useUndoSend';
import { useMovedNotice } from '../composables/useMovedNotice';
import { useT } from '../../../../base/frontend/lib/translate';
import type { ConversationOut } from '../operations/conversations';
import type { DraftOut, DraftRowOut, DraftSentOut } from '../operations/drafts';
import { readFailed } from '../../../../base/frontend/lib/live-read';

const tabs = useAppTabs('email_inbox');
const t = useT();
const session = useSession();
const zone = useBusinessZone();
useInboxAssistant(t);

const { data: accountList, pending: accountsPending, error: accountsError } = useLive('email_inbox.account.list', {});
const accounts = computed(() => accountList.value?.rows);
const { accountId, view, search, order, filters, windows, filtered, unread, query, data, status, pending, error, refresh: retry } = useInboxList(() => accounts.value);
const filtering = useInboxFilters(() => accountId.value, () => accounts.value ?? []);
watch(filtering.query, (now) => (filters.value = now), { immediate: true });
const { chips, fields: filterFields, screenFilters } = filtering;

const blocked = computed(() => blockingError(error.value ?? accountsError.value));
const noAccounts = computed(() => accounts.value?.length === 0);
const emptyReason = computed(() => (accountList.value?.any_connected ? 'no_access' : 'none'));
const listError = computed(() => (readFailed(status.value, error.value, data.value !== undefined) && !blocked.value ? t('email_inbox.inbox.loadError') : undefined));

const reading = useCommand('email_inbox.account.refresh');
// Reading now is only a head start: each account is read on its own rhythm anyway, so a refusal here says nothing.
onMounted(() => void reading.run({}).catch(() => undefined));

const panes = useInboxPane();
const folder = useFolders();
const { undoable } = useUndoSend();
const moved = useMovedNotice((id) => openConversation({ id } as ConversationOut));
const scheduling = useScheduledSend(() => zone.value);
/** Each new email opened is a page of its own; once kept, its draft goes on in that same page. */
let newOnes = 0;
const keptAs = new Map<string, string>();
const composeKey = computed(() => {
  const open = panes.pane.value;
  if (open?.kind !== 'compose') return '';
  return open.id ? (keptAs.get(open.id) ?? open.id) : `new-${newOnes}`;
});
const opened = useTemplateRef<{ flush: () => Promise<boolean>; showWritten: () => Promise<void>; pageLeft?: () => Promise<void> }>('opened');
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
/** How many times what was open was let go: each time, it opens again from what is kept. */
const released = ref(0);
// Ionic keeps the inbox mounted under the screen opened over it, and a link to what it has open shows this same page:
// what leaving asked about was discarded, so once the page is out of sight what is open starts again; a new email left
// with nothing to ask about says it is kept then, not when the way back unmounts it.
onIonViewDidLeave(() => {
  if (!holding.value) return void opened.value?.pageLeft?.();
  holding.value = false;
  released.value += 1;
});
watch(
  () => JSON.stringify(pane.value),
  () => {
    holding.value = false;
    sending.value = false;
  },
);

async function leaveThen(step: () => Promise<void>): Promise<void> {
  if (sending.value) return;
  if (!(await (opened.value?.flush() ?? true))) holding.value = true;
  if (!(await mayLeave())) return opened.value?.showWritten();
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

function compose(draftId: string | null = null): void {
  if (pane.value?.kind === 'compose' && pane.value.id === draftId) return;
  const by = focus.focused();
  void leaveThen(async () => {
    focus.remember(by);
    if (!draftId) newOnes += 1;
    await panes.compose(draftId);
  });
}

function openDraft(row: DraftRowOut): void {
  if (row.conversation_id) openConversation({ id: row.conversation_id } as ConversationOut);
  else compose(row.id);
}

/** Taken back: a reply shows again in its conversation, a new email on its page. */
function undone(draft: DraftOut): void {
  if (draft.conversation_id) openConversation({ id: draft.conversation_id } as ConversationOut);
  else compose(draft.id);
}

function sent(out: DraftSentOut): void {
  holding.value = false;
  if (pane.value?.kind === 'compose') void panes.close();
  undoable(out, undone);
}

/** Scheduled: a new email's page closes, a reply stays in its conversation, and a notice says when it leaves. */
function scheduled(out: DraftOut): void {
  holding.value = false;
  if (pane.value?.kind === 'compose') void panes.close();
  scheduling.announce(out, undone);
}

/** A new email once kept: its address names its draft, so a reload or a link goes on with it. */
function kept(draft: DraftOut): void {
  if (pane.value?.kind !== 'compose' || pane.value.id === draft.id) return;
  keptAs.set(draft.id, composeKey.value);
  void panes.nameDraft(draft.id);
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
      v-if="noAccounts && !blocked && pane?.kind !== 'conversation'"
      :reason="emptyReason"
      @connect="connecting = true"
    />
    <InboxLayout
      v-else-if="!blocked"
      :open="pane !== null"
      :alone="noAccounts"
    >
      <template #accounts>
        <AccountColumn
          v-model:selected="accountId"
          :folder="folder.open.value"
          :counts="folder.counts.value"
          :accounts="accounts"
          :loading="accountsPending"
          @update:folder="folder.show"
          @connect="connecting = true"
        />
      </template>
      <DraftsTable
        v-if="folder.open.value"
        :key="folder.open.value"
        :zone="zone"
        :folder="folder.open.value"
        @open="openDraft"
      />
      <template v-else>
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
          :loading="pending"
          :error="listError"
          :page="windows.page.value"
          :page-size="windows.pageSize.value"
          :show-account="accountId === ''"
          :filtered="filtered"
          :zone="zone"
          :filters="filtering.filters.value"
          :filter-fields="filterFields"
          :screen-filters="screenFilters"
          :current="pane?.kind === 'conversation' ? pane.id : null"
          @open="openConversation"
          @compose="compose()"
          @filters-change="(applied) => (filtering.filters.value = applied)"
          @page-change="windows.goToPage"
          @page-size-change="windows.setPageSize"
          @load-more="windows.loadMore"
          @retry="retry"
        />
      </template>
      <template #pane="{ wide }">
        <ConversationPane
          v-if="pane?.kind === 'conversation'"
          :key="`${pane.id}:${released}`"
          ref="opened"
          :conversation-id="pane.id"
          :zone="zone"
          :wide="wide"
          :accounts="accounts ?? []"
          @sent="sent"
          @scheduled="scheduled"
          @moved="moved"
          @close="leaveThen(panes.close)"
          @dirty="(now) => (holding = now)"
          @sending="(now) => (sending = now)"
        />
        <ComposePane
          v-else-if="pane?.kind === 'compose'"
          :key="`${composeKey}:${released}`"
          ref="opened"
          :accounts="accounts ?? []"
          :account-id="accountId"
          :draft-id="pane.id"
          :zone="zone"
          :wide="wide"
          @close="leaveThen(panes.close)"
          @sent="sent"
          @scheduled="scheduled"
          @saved="kept"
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
