<script setup lang="ts">
// A conversation in the inbox's page, beside the list or on the whole page: its subject at the top with its own way
// out, the contact and the account, its facts, the thread from the oldest email to the most recent and, for whoever may
// answer, the composer to reply or leave a note. The reply is kept as a draft by itself; a note half written, or a draft
// that could not be kept, is told to the page, which asks before throwing it away. What is scheduled shows after the
// thread, its author's buttons acting on it. The assistant opens beside it from the composer, without closing anything,
// and writes the reply in it. Each email answers, answers all or forwards from its own buttons, and the conversation's
// from its top: a forward opens in the composer's place, from the conversation's account, until a reply is picked
// again. An email moved to a new conversation is told to the page, which opens it.
import { InboxAssignee, InboxNote, type InboxPerson, type InboxStatus, InboxStatusChoice, InlineFeedback } from '@erplora/ui/components';
import { type ApiError, useLive, useLiveClient } from '@erplora/ui/sdk';
import { useSession } from '@erplora/ui/shell';
import { computed, nextTick, ref, shallowRef, useTemplateRef, watch } from 'vue';

import { useConversation } from '../composables/useConversation';
import { once } from '../composables/useDraft';
import { useNotes } from '../composables/useNotes';
import { useScheduledSend } from '../composables/useScheduledSend';
import { useBackIfRefused } from '../../../../base/frontend/lib/saved-switch';
import { useLocale, useT } from '../../../../base/frontend/lib/translate';
import { useTeamSearch } from '../composables/useTeamSearch';
import { threadTime } from '../lib/time';
import ConversationFacts from './ConversationFacts.vue';
import ConversationHead from './ConversationHead.vue';
import type { Answering } from '../lib/answering';
import type { DraftOut, DraftSentOut } from '../operations/drafts';
import type { AccountOut } from '../operations/accounts';
import type { MessageOut, MovedOut } from '../operations/messages';
import EmailComposer from './EmailComposer.vue';
import PaneTop from './PaneTop.vue';
import ScheduledMessage from './ScheduledMessage.vue';
import ThreadView from './ThreadView.vue';

const TESTID = 'email-inbox-conversation';

const props = withDefaults(
  defineProps<{
    conversationId: string;
    zone: string | undefined;
    wide: boolean;
    /** The accounts a forward may go from. */
    accounts?: readonly AccountOut[];
  }>(),
  { accounts: () => [] },
);
const emit = defineEmits<{
  close: [];
  dirty: [holding: boolean];
  sending: [now: boolean];
  sent: [sent: DraftSentOut];
  scheduled: [draft: DraftOut];
  /** An email of it moved to a new conversation. */
  moved: [moved: MovedOut];
}>();

const t = useT();
const locale = useLocale();
const session = useSession();
const canReply = computed(() => session.can('email_inbox.reply'));
const view = useConversation(() => props.conversationId);
const { conversation, detailError, noAccess, messages, notes, actionError } = view;
const { backIfRefused, repaint: statusRepaint } = useBackIfRefused();

const changeStatus = (status: InboxStatus): Promise<void> =>
  backIfRefused(view.act('email_inbox.conversation.set_status', { status }));

const noting = useNotes(() => props.conversationId);
const { text: noteText } = noting;
const teamSearch = useTeamSearch(() => conversation.value?.account_id ?? '');
const me = computed(() => session.user.value?.id ?? '');
const assignee = computed<InboxPerson | null>(() =>
  conversation.value?.assigned_to_id ? { id: conversation.value.assigned_to_id, name: conversation.value.assigned_to_name } : null,
);
const when = (value: string) => threadTime(value, { locale: locale.value, timeZone: props.zone });
/** The reply is on its way: the conversation stays until it is taken or refused. */
const sending = ref(false);
watch(sending, (now) => emit('sending', now));
/** A draft that could not be kept, or an internal note half written: leaving it asks first. */
const replying = ref(false);
const writing = computed(() => replying.value || noteText.value.trim() !== '');
watch(writing, (now) => emit('dirty', now));
const composer = useTemplateRef<InstanceType<typeof EmailComposer>>('composer');
const thread = computed(() => messages.data.value?.rows ?? []);
const threadRead = computed(() => !!messages.data.value);
const kept = useLive('email_inbox.draft.for_conversation', { conversation_id: props.conversationId });
const scheduled = computed(() => kept.data.value?.scheduled ?? []);
const scheduling = useScheduledSend(() => props.zone);
/** The reply it writes, in this conversation: the page opens another one in a new pane. */
const target = { conversationId: props.conversationId };
/** The email a forward opened in the composer's place forwards; none while it replies. */
const forwarding = shallowRef<MessageOut | null>(null);
/** The account a forward goes from: the conversation's, unless the person picks another of theirs. */
const forwardAccount = ref('');
const forwardTarget = { accountId: () => forwardAccount.value || conversation.value?.account_id || '', draftId: null };
const client = useLiveClient();
const moving = ref(false);

/** Answer ``message`` (or the email a reply answers) as ``mode`` says: a reply in the composer, a forward in its place. */
async function answer(mode: Answering | 'forward', message?: MessageOut): Promise<void> {
  if (mode === 'forward') {
    await once(threadRead);
    forwardAccount.value = conversation.value?.account_id ?? '';
    forwarding.value = message ?? thread.value.find((one) => one.direction === 'inbound') ?? thread.value[0] ?? null;
  } else {
    forwarding.value = null;
    await nextTick();
    await composer.value?.answer(mode, message?.id);
  }
  await showWritten();
}

/** Brings into view what is being written. */
async function showWritten(): Promise<void> {
  await nextTick();
  await composer.value?.show();
}

/** The forward was sent or scheduled: the composer replies again, and the page says it. */
function forwardLeft(how: 'sent', out: DraftSentOut): void;
function forwardLeft(how: 'scheduled', out: DraftOut): void;
function forwardLeft(how: 'sent' | 'scheduled', out: DraftSentOut | DraftOut): void {
  forwarding.value = null;
  if (how === 'sent') emit('sent', out as DraftSentOut);
  else emit('scheduled', out as DraftOut);
}

async function moveToNew(message: MessageOut): Promise<void> {
  moving.value = true;
  try {
    emit('moved', await client.api.call('email_inbox.message.move_to_new', { id: message.id }));
  } catch (failure) {
    actionError.value = failure as ApiError;
  } finally {
    moving.value = false;
  }
}

const title = computed(
  () => conversation.value?.subject || t(detailError.value ? 'email_inbox.conversation.title' : 'email_inbox.conversation.loading'),
);
const threadError = computed(() => (messages.error.value && !detailError.value ? messages.error.value.message : undefined));

/** Before the page leaves it: the reply is kept now; whether nothing written is lost. */
const flush = async (): Promise<boolean> => (composer.value ? composer.value.flush() : true);
defineExpose({ flush, showWritten });
</script>

<template>
  <section
    class="ei-pane"
    :data-testid="TESTID"
    :aria-label="title"
  >
    <PaneTop
      :title="title"
      :wide="wide"
      :testid="TESTID"
      :held="sending"
      :copy-link="!!conversation && !noAccess"
      @close="emit('close')"
    />
    <p
      v-if="!conversation && !detailError"
      class="ei-pane__loading"
      data-testid="email-inbox-conversation-loading"
    >
      {{ t('email_inbox.conversation.loading') }}
    </p>
    <InlineFeedback
      v-if="noAccess"
      tone="warning"
      data-testid="email-inbox-conversation-no-access"
      :heading="t('email_inbox.conversation.noAccess')"
    />
    <InlineFeedback
      v-else-if="detailError"
      tone="danger"
      data-testid="email-inbox-conversation-error"
      :heading="t('email_inbox.conversation.loadError')"
    >
      {{ detailError.message }}
    </InlineFeedback>
    <!-- A failed read of a conversation already shown says so above and keeps it, with what is being written. -->
    <template v-if="conversation && !noAccess">
      <ConversationHead
        :conversation="conversation"
        :busy="view.busy.value"
        @move="(change) => view.act('email_inbox.conversation.move', change)"
        @answer="(mode) => answer(mode)"
      />
      <ConversationFacts
        :conversation="conversation"
        :busy="view.busy.value"
        @link="(change) => view.act('email_inbox.conversation.link_customer', change)"
      >
        <template #assignee>
          <InboxAssignee
            testid="email-inbox-detail"
            :assignee="assignee"
            :me="me"
            :can-assign="session.can('email_inbox.assign')"
            :search="teamSearch"
            :pending="view.busy.value"
            @assign="(personId) => view.act('email_inbox.conversation.assign', { assignee_id: personId })"
            @assign-to-me="view.act('email_inbox.conversation.assign', { assignee: 'me', only_if_unassigned: true })"
            @unassign="view.act('email_inbox.conversation.assign', { unassign: true })"
          />
        </template>
        <template #status>
          <InboxStatusChoice
            :key="statusRepaint"
            testid="email-inbox-detail-status"
            :status="conversation.status"
            @change="changeStatus"
          />
        </template>
      </ConversationFacts>
      <InlineFeedback
        v-if="noting.deleteError.value"
        tone="danger"
        answers
        dismissible
        data-testid="email-inbox-note-error"
        :heading="t('email_inbox.conversation.actionError')"
        @dismiss="noting.deleteError.value = ''"
      >
        {{ noting.deleteError.value }}
      </InlineFeedback>
      <InlineFeedback
        v-if="actionError"
        tone="danger"
        answers
        dismissible
        data-testid="email-inbox-action-error"
        :heading="t('email_inbox.conversation.actionError')"
        @dismiss="actionError = null"
      >
        {{ actionError.message }}
      </InlineFeedback>
      <ThreadView
        :conversation-id="conversationId"
        :subject="conversation.subject"
        :zone="zone"
        :messages="messages.data.value?.rows ?? []"
        :notes="notes?.rows ?? []"
        :loading="messages.status.value === 'loading'"
        :error="threadError"
        :has-more="view.hasMore.value"
        :actions="canReply && !moving"
        @earlier="view.earlier"
        @retry="(failed) => view.retry(failed.id)"
        @answer="(message, mode) => answer(mode, message)"
        @move="moveToNew"
      >
        <template #note="{ note }">
          <InboxNote
            :testid="`email-inbox-note-${note.id}`"
            :text="note.text"
            :author="note.author_name"
            :at="note.created_at"
            :time="when(note.created_at)"
            :can-delete="note.can_delete"
            @delete="noting.remove(note)"
          />
        </template>
      </ThreadView>
      <ScheduledMessage
        v-for="one in scheduled"
        :key="one.id"
        :draft="one"
        :zone="zone"
        :contact="conversation.display_name"
        :busy="scheduling.busy(one.id)"
        :can-take="canReply"
        @send-now="scheduling.sendNow(one)"
        @reschedule="(at) => scheduling.reschedule(one, at)"
        @cancel="scheduling.cancel(one, () => undefined, { quiet: true })"
        @take="scheduling.take(one)"
      />
      <EmailComposer
        v-if="canReply && forwarding"
        :key="forwarding.id"
        ref="composer"
        v-model:account="forwardAccount"
        testid="email-inbox-forward"
        :target="forwardTarget"
        :forward-of="forwarding"
        :accounts="accounts"
        :zone="zone"
        @holding="(now) => (replying = now)"
        @sending="(now) => (sending = now)"
        @sent="forwardLeft('sent', $event)"
        @scheduled="forwardLeft('scheduled', $event)"
        @reply="(mode) => answer(mode)"
        @discarded="forwarding = null"
      />
      <EmailComposer
        v-else-if="canReply"
        ref="composer"
        v-model:note="noteText"
        testid="email-inbox-composer"
        :target="target"
        :zone="zone"
        :address="conversation.account_address"
        :contact="conversation.display_name"
        :subject="conversation.subject"
        :thread="thread"
        :note-pending="noting.adding.value"
        :note-error="noting.error.value"
        @holding="(now) => (replying = now)"
        @sending="(now) => (sending = now)"
        @sent="(out) => emit('sent', out)"
        @scheduled="(out) => emit('scheduled', out)"
        @add-note="noting.add"
        @forward="(message) => answer('forward', message)"
      />
    </template>
  </section>
</template>

<style scoped>
.ei-pane {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}
.ei-pane__loading {
  margin: 0;
  color: var(--ep-text-muted);
}
</style>
