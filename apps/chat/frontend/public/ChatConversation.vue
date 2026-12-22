<script setup lang="ts">
// The open chat page's own part, in the website's Bootstrap: the conversation, then the box to write in, with the
// business's words. Before the first message, the customer's email goes above the box, sent with it, and who uses it
// under the box; once the conversation has its key, under it, whether its answers go by email. A key that opens nothing
// goes back to the start, which says so: for the key this browser kept, that the link to continue is in the email. A
// message with an email that already has its conversation shows nothing of it, and says where its link went. A
// conversation the business blocked takes no message, and says why above the box. Each new answer of the business rings.
// With reCAPTCHA on, Google's script watches the page and its words stand under the box, in place of its badge.
import { type ApiClient, ApiError, useRecaptcha } from '@erplora/ui/sdk';
import { shallowRef, useTemplateRef, watch } from 'vue';

import { openInBrowser } from '../../../../base/frontend/lib/browser-file';
import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { useAnswerRing } from '../composables/useAnswerRing';
import { useAttachments } from '../composables/useAttachments';
import { useConversation } from '../composables/useConversation';
import { type ConversationLink, useConversationKey } from '../composables/useConversationKey';
import { useEmails } from '../composables/useEmails';
import { isEmailAddress } from '../lib/email';
import type { SupportChatDraft } from '../lib/ui-parts';
import ChatComposer from './ChatComposer.vue';
import ChatEmails from './ChatEmails.vue';
import ChatStart from './ChatStart.vue';
import ChatThread from './ChatThread.vue';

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

const GOOGLE_PRIVACY = 'https://policies.google.com/privacy';
const GOOGLE_TERMS = 'https://policies.google.com/terms';

const { t } = useBaseI18n();
const thread = useTemplateRef<InstanceType<typeof ChatThread>>('thread');
/** Why the file pressed could not be opened; '' when nothing failed. */
const fileFailed = shallowRef('');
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
const { thread: messages, loading, failed, lost, emails, blocked, emailed, send, loadEarlier, retry } = conversation;
const choice = useEmails(props.api, keys, conversation);
useAnswerRing(messages);
const { shown, attachmentUrl, open } = useAttachments(
  {
    fetch: (attachment) => props.api.call('chat.public.attachment', { key: key.value, attachment_id: attachment.id }),
    messages: () => messages.value.messages,
  },
  {
    openFile: (attachment, fetchIt) => {
      fileFailed.value = '';
      return openInBrowser(attachment, fetchIt);
    },
    failed: (message) => {
      fileFailed.value = message;
    },
  },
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
      // The server is stricter than the browser («ana@gmail»), and its words for that are the Customers app's.
      emailError.value = refusal.code === 'invalid_payload' ? t('chat.start.emailInvalid') : refusal.fields.email;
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
  <ChatThread
    ref="thread"
    :messages="shown"
    :loading="loading"
    :failed="failed"
    :has-more="messages.hasMore"
    :label="$t('chat.door.conversation', { business: businessName })"
    :empty-heading="$t('chat.door.emptyHeading')"
    :agent-name="businessName"
    :attachment-url="attachmentUrl"
    @retry="retry"
    @load-more="loadEarlier"
    @open-attachment="open"
  />
  <div class="card-footer bg-body px-3 pt-2 pb-3 chat-card__footer">
    <p
      v-if="fileFailed"
      class="alert alert-danger small py-2 mb-2"
      role="alert"
      data-testid="chat-file-failed"
    >
      {{ fileFailed }}
    </p>
    <ChatComposer
      :send="sendMessage"
      :can-send="!blocked"
      @sent="thread?.stick()"
    >
      <template #fields>
        <ChatStart
          v-if="!key"
          v-model:email="email"
          v-model:website="website"
          :error="emailError"
          :lost="lost"
          :emailed="emailed"
        />
        <p
          v-else-if="blocked"
          class="alert alert-warning small py-2 mb-2"
          role="status"
          data-testid="chat-blocked"
        >
          {{ $t('chat.door.blocked') }}
        </p>
      </template>
    </ChatComposer>
    <p
      v-if="!key"
      class="small text-body-secondary text-center mt-2 mb-0"
      data-testid="chat-privacy"
    >
      {{ $t('chat.start.privacy', { business: businessName }) }}
      <a
        :href="privacyPolicyUrl"
        target="_blank"
        rel="noopener noreferrer"
      >{{ $t('chat.start.privacyLink') }}</a>.
    </p>
    <ChatEmails
      v-else
      class="mt-2"
      :emails="emails"
      :asking="choice.asking.value"
      :pending="choice.pending.value"
      :error="choice.error.value"
      @stop="choice.stop"
      @cancel="choice.cancel"
      @resume="choice.resume"
    />
    <i18n-t
      v-if="recaptchaSiteKey"
      keypath="chat.door.recaptcha"
      tag="p"
      scope="global"
      class="chat-card__recaptcha text-body-secondary text-center mt-1 mb-0"
      data-testid="chat-recaptcha"
    >
      <template #privacy>
        <a
          :href="GOOGLE_PRIVACY"
          target="_blank"
          rel="noopener noreferrer"
        >{{ $t('chat.door.recaptchaPrivacy') }}</a>
      </template>
      <template #terms>
        <a
          :href="GOOGLE_TERMS"
          target="_blank"
          rel="noopener noreferrer"
        >{{ $t('chat.door.recaptchaTerms') }}</a>
      </template>
    </i18n-t>
  </div>
</template>
