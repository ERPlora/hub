<script setup lang="ts">
// The open chat page's own part: the conversation, in the same window as ERPlora's support chat with the business's
// words. Before the first message, the customer's email goes above the box, sent with it, and who uses it under the box;
// once the conversation has its key, under it, whether its answers go by email. A key that opens nothing goes back to
// the start, which says so: for the key this browser kept, that the link to continue is in the email. A message with an email that already has its conversation shows nothing of it, and says
// where its link went. A conversation the business blocked takes no message, and says why above the box. Each new
// answer of the business rings.
import { InlineFeedback, PrivacyNotice, SupportChat, type SupportChatDraft } from '@erplora/ui/components';
import { type ApiClient, ApiError, useRecaptcha } from '@erplora/ui/sdk';
import { shallowRef, watch } from 'vue';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { useAnswerRing } from '../composables/useAnswerRing';
import { useAttachments } from '../composables/useAttachments';
import { useConversation } from '../composables/useConversation';
import { type ConversationLink, useConversationKey } from '../composables/useConversationKey';
import { useEmails } from '../composables/useEmails';
import { isEmailAddress } from '../lib/email';
import ChatEmails from './ChatEmails.vue';
import ChatStart from './ChatStart.vue';

const props = defineProps<{
  api: ApiClient;
  slug: string;
  /** What the page's address brings: an email's key, and whether it is the link to stop the emails. */
  link: ConversationLink;
  /** The business's name, or the words for it when it has none. */
  businessName: string;
  privacyPolicyUrl: string;
  /** reCAPTCHA's site key: Google's script loads with the conversation, whose messages it checks; empty while off. */
  recaptchaSiteKey: string;
}>();
/** A message found the chat closed to customers. */
const emit = defineEmits<{ closed: [] }>();

const { t } = useBaseI18n();
const keys = useConversationKey(props.slug, props.link);
const { key } = keys;
const email = shallowRef('');
const website = shallowRef('');
/** What the email lacks, in the page's or the server's words. */
const emailError = shallowRef('');
const conversation = useConversation(props.api, keys, {
  contact: () => ({ email: email.value.trim(), website: website.value }),
  keptKeyLost: () => t('chat.start.inYourEmail'),
});
const { thread, loading, failed, lost, emails, blocked, emailed, send, loadEarlier, retry } = conversation;
const choice = useEmails(props.api, keys, conversation);
useAnswerRing(thread);
const { shown, attachmentUrl, open } = useAttachments(
  {
    fetch: (attachment) => props.api.call('chat.public.attachment', { key: key.value, attachment_id: attachment.id }),
    messages: () => thread.value.messages,
  },
  { t },
);
useRecaptcha(() => props.recaptchaSiteKey);

watch(email, () => {
  emailError.value = '';
});

function lacks(): string {
  if (!email.value.trim()) return t('chat.start.emailRequired');
  return isEmailAddress(email.value) ? '' : t('chat.start.emailInvalid');
}

/** Sends a message; `false` when it is held back because of the email, which says why under its field. */
async function sendMessage(draft: SupportChatDraft): Promise<boolean> {
  const starting = !key.value;
  emailError.value = starting ? lacks() : '';
  if (emailError.value) return false;
  try {
    await send(draft);
    return true;
  } catch (error) {
    const refusal = error instanceof ApiError ? error : null;
    if (starting && refusal?.fields?.email) {
      emailError.value = refusal.fields.email;
      return false;
    }
    if (refusal?.code === 'chat.closed') emit('closed');
    // Said above the box once the conversation knows it is blocked: what was written stays there.
    if (blocked.value) return false;
    throw error;
  }
}
</script>

<template>
  <div :class="['chat-conversation', { 'chat-conversation--protected': recaptchaSiteKey }]">
    <SupportChat
      class="chat-conversation__chat"
      :messages="shown"
      :loading="loading"
      :failed="failed"
      :has-more="thread.hasMore"
      support-email=""
      :label="$t('chat.door.conversation', { business: businessName })"
      :empty-heading="$t('chat.door.emptyHeading')"
      empty-message=""
      :agent-name="businessName"
      :attachment-url="attachmentUrl"
      :can-send="!blocked"
      :send="sendMessage"
      @retry="retry"
      @load-more="loadEarlier"
      @open-attachment="open"
    >
      <template
        v-if="!key || blocked"
        #fields
      >
        <ChatStart
          v-if="!key"
          v-model:email="email"
          v-model:website="website"
          :error="emailError"
          :lost="lost"
          :emailed="emailed"
        />
        <InlineFeedback
          v-else
          tone="warning"
          role="status"
          data-testid="chat-blocked"
        >
          {{ $t('chat.door.blocked') }}
        </InlineFeedback>
      </template>
    </SupportChat>
    <PrivacyNotice
      v-if="!key"
      class="ion-text-center ion-padding-horizontal"
      testid="chat-privacy"
      :text="$t('chat.start.privacy', { business: businessName })"
      :link-label="$t('chat.start.privacyLink')"
      :href="privacyPolicyUrl"
    />
    <ChatEmails
      v-else
      :emails="emails"
      :asking="choice.asking.value"
      :pending="choice.pending.value"
      :error="choice.error.value"
      @stop="choice.stop"
      @cancel="choice.cancel"
      @resume="choice.resume"
    />
  </div>
</template>

<style scoped>
/* The conversation takes the column's height and its notes keep under it, off the frame's edge and a phone's bar. */
.chat-conversation {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-height: 0;
  padding-bottom: max(8px, env(safe-area-inset-bottom));
}
/* The chat's frame has no padding of its own: the messages and the box keep off its edges. */
.chat-conversation__chat {
  flex: 1 1 auto;
  height: auto;
  min-height: 0;
  box-sizing: border-box;
  padding: 0 12px;
}

/* Up to this width the conversation's column reaches the bottom right corner, and Google's badge there would cover
   the send button. */
@media (max-width: 875px) {
  .chat-conversation--protected {
    padding-bottom: max(var(--ep-recaptcha-badge-room), env(safe-area-inset-bottom));
  }
}
</style>
