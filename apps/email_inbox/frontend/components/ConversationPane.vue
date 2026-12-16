<script setup lang="ts">
// A conversation in the inbox's page, beside the list or on the whole page: its subject at the top with its own way
// out, the contact and the account, its facts, the thread from the oldest email to the most recent and, for whoever may
// answer, the composer to reply or leave a note. The reply is kept as a draft by itself; a note half written, or a draft
// that could not be kept, is told to the page, which asks before throwing it away. What is scheduled shows after the
// thread, its author's buttons acting on it. The assistant opens beside it and takes the reply's question, without
// closing anything.
import { InboxAssignee, InboxNote, type InboxPerson, InboxStatusChoice, InlineFeedback } from '@erplora/ui/components';
import { useLive } from '@erplora/ui/sdk';
import { useSession } from '@erplora/ui/shell';
import { computed, ref, useTemplateRef, watch } from 'vue';

import { useAssistantDraft } from '../composables/useAssistantDraft';
import { useConversation } from '../composables/useConversation';
import { useNotes } from '../composables/useNotes';
import { useScheduledSend } from '../composables/useScheduledSend';
import { useLocale, useT } from '../../../../base/frontend/lib/translate';
import { useTeamSearch } from '../composables/useTeamSearch';
import { threadTime } from '../lib/time';
import ConversationFacts from './ConversationFacts.vue';
import ConversationHead from './ConversationHead.vue';
import type { DraftOut, DraftSentOut } from '../operations/drafts';
import EmailComposer from './EmailComposer.vue';
import PaneTop from './PaneTop.vue';
import ScheduledMessage from './ScheduledMessage.vue';
import ThreadView from './ThreadView.vue';

const TESTID = 'email-inbox-conversation';

const props = defineProps<{ conversationId: string; zone: string | undefined; wide: boolean }>();
const emit = defineEmits<{
  close: [];
  dirty: [holding: boolean];
  sending: [now: boolean];
  sent: [sent: DraftSentOut];
  scheduled: [draft: DraftOut];
}>();

const t = useT();
const locale = useLocale();
const session = useSession();
const canReply = computed(() => session.can('email_inbox.reply'));
const view = useConversation(() => props.conversationId);
const { conversation, detailError, noAccess, messages, notes, actionError } = view;
const noting = useNotes(() => props.conversationId);
const { text: noteText } = noting;
const teamSearch = useTeamSearch(() => conversation.value?.account_id ?? '');
const me = computed(() => session.user.value?.id ?? '');
const assignee = computed<InboxPerson | null>(() =>
  conversation.value?.assigned_to_id ? { id: conversation.value.assigned_to_id, name: conversation.value.assigned_to_name } : null,
);
const when = (value: string) => threadTime(value, { locale: locale.value, timeZone: props.zone });
const assistant = useAssistantDraft();
/** The reply is on its way: the conversation stays until it is taken or refused. */
const sending = ref(false);
watch(sending, (now) => emit('sending', now));
/** A draft that could not be kept, or an internal note half written: leaving it asks first. */
const replying = ref(false);
const writing = computed(() => replying.value || noteText.value.trim() !== '');
watch(writing, (now) => emit('dirty', now));
const composer = useTemplateRef<InstanceType<typeof EmailComposer>>('composer');
const thread = computed(() => messages.data.value?.rows ?? []);
const kept = useLive('email_inbox.draft.for_conversation', { conversation_id: props.conversationId });
const scheduled = computed(() => kept.data.value?.scheduled ?? []);
const scheduling = useScheduledSend(() => props.zone);
/** The reply it writes, in this conversation: the page opens another one in a new pane. */
const target = { conversationId: props.conversationId };

/** The assistant opens beside the conversation with the reply's question, the conversation named. */
function assist(): void {
  const shown = conversation.value;
  if (!shown) return;
  assistant.draft(t('email_inbox.composer.assistQuestion', { contact: shown.display_name, subject: shown.subject, account: shown.account_address }));
}

const title = computed(() => conversation.value?.subject || t('email_inbox.conversation.loading'));
const threadError = computed(() => (messages.error.value && !detailError.value ? messages.error.value.message : undefined));

/** Before the page leaves it: the reply is kept now; whether nothing written is lost. */
const flush = async (): Promise<boolean> => (composer.value ? composer.value.flush() : true);
defineExpose({ flush });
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
            testid="email-inbox-detail-status"
            :status="conversation.status"
            @change="(status) => view.act('email_inbox.conversation.set_status', { status })"
          />
        </template>
      </ConversationFacts>
      <InlineFeedback
        v-if="noting.deleteError.value"
        tone="danger"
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
        @earlier="view.earlier"
        @retry="(failed) => view.retry(failed.id)"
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
        v-if="canReply"
        ref="composer"
        v-model:note="noteText"
        testid="email-inbox-composer"
        :target="target"
        :zone="zone"
        :address="conversation.account_address"
        :contact="conversation.display_name"
        :thread="thread"
        :schedulable="conversation.channel !== 'chat'"
        :note-pending="noting.adding.value"
        :note-error="noting.error.value"
        @holding="(now) => (replying = now)"
        @sending="(now) => (sending = now)"
        @sent="(out) => emit('sent', out)"
        @scheduled="(out) => emit('scheduled', out)"
        @assist="assist"
        @add-note="noting.add"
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
