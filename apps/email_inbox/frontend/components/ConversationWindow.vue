<script setup lang="ts">
// A conversation in its window above the list (the whole screen of a phone): its subject as the title, the contact and
// the account, its facts, the thread from the oldest email to the most recent and, for whoever may answer, the box to
// reply or leave a note. Back, the close button and Escape ask before throwing away a reply being written.
import { FormModal, InlineFeedback } from '@erplora/ui/components';
import { useSession } from '@erplora/ui/shell';
import { computed, ref } from 'vue';

import { useUnsavedChanges } from '../../../../base/frontend/lib/unsaved-changes';
import { useAssistantDraft } from '../composables/useAssistantDraft';
import { useConversation } from '../composables/useConversation';
import { useT } from '../composables/useT';
import ConversationFacts from './ConversationFacts.vue';
import ConversationHead from './ConversationHead.vue';
import ReplyComposer from './ReplyComposer.vue';
import ThreadView from './ThreadView.vue';

const TESTID = 'email-inbox-conversation';

const props = defineProps<{ conversationId: string; zone: string | undefined }>();
const emit = defineEmits<{ close: [] }>();

const t = useT();
const session = useSession();
const canReply = computed(() => session.can('email_inbox.reply'));
const view = useConversation(() => props.conversationId);
const { conversation, detailError, noAccess, messages, notes, actionError } = view;

const open = computed({
  get: () => true,
  set: (now: boolean) => {
    if (!now) emit('close');
  },
});
const holding = ref(false);
const canDismiss = useUnsavedChanges(TESTID, holding);
const assistant = useAssistantDraft();

/** The window gives way to the assistant (asking first about a reply being written), with the conversation named. */
async function assist(): Promise<void> {
  const shown = conversation.value;
  if (!shown || !(await canDismiss())) return;
  emit('close');
  assistant.draft(t('email_inbox.composer.assistQuestion', { contact: shown.display_name, subject: shown.subject, account: shown.account_address }));
}

const title = computed(() => conversation.value?.subject || t('email_inbox.conversation.loading'));
const threadError = computed(() => (messages.error.value && !detailError.value ? messages.error.value.message : undefined));
</script>

<template>
  <FormModal
    v-model:open="open"
    readonly
    size="lg"
    phone-layout="fullscreen"
    :testid="TESTID"
    :title="title"
    :can-dismiss="canDismiss"
  >
    <div class="ei-window">
      <p
        v-if="!conversation && !detailError"
        class="ei-window__loading"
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
      <template v-if="conversation && !detailError">
        <ConversationHead
          :conversation="conversation"
          :busy="view.busy.value"
          @move="(change) => view.act('email_inbox.conversation.move', change)"
        />
        <ConversationFacts
          :conversation="conversation"
          :busy="view.busy.value"
          @link="(change) => view.act('email_inbox.conversation.link_customer', change)"
        />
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
        />
      </template>
    </div>
    <template #footer>
      <ReplyComposer
        v-if="conversation && !detailError && canReply"
        :conversation="conversation"
        @dirty="(now) => (holding = now)"
        @assist="assist"
      />
    </template>
  </FormModal>
</template>

<style scoped>
.ei-window {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.ei-window__loading {
  margin: 0;
  color: var(--ep-text-muted);
}
</style>
