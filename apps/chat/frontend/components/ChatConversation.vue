<script setup lang="ts">
// The open chat page's own part: on a first visit, the step that asks for the name and the email; then the conversation,
// in the same window as ERPlora's support chat with the business's words. A key that opens nothing sends the customer
// back to the first step, which says so.
import { SupportChat, type SupportChatDraft } from '@erplora/ui/components';
import { type ApiClient, ApiError, type FieldErrors, useRecaptcha } from '@erplora/ui/sdk';
import { computed, shallowRef, watch } from 'vue';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { useAttachments } from '../composables/useAttachments';
import { type Contact, useConversation } from '../composables/useConversation';
import { useConversationKey } from '../composables/useConversationKey';
import ChatStart from './ChatStart.vue';

const props = defineProps<{
  api: ApiClient;
  slug: string;
  /** The business's name, or the words for it when it has none. */
  businessName: string;
  privacyPolicyUrl: string;
  /** reCAPTCHA's site key: Google's script loads with the conversation, whose messages it checks; empty while off. */
  recaptchaSiteKey: string;
}>();

const { t } = useBaseI18n();
const keys = useConversationKey(props.slug);
const { key } = keys;
/** The customer's details from the first step, until the first message gives the conversation its key. */
const contact = shallowRef<Contact | null>(null);
const { thread, loading, failed, lost, send, loadEarlier, retry } = useConversation(props.api, keys, {
  contact: () => contact.value ?? { name: '', email: '', website: '' },
});
const { shown, attachmentUrl, open } = useAttachments(
  props.api,
  { key: () => key.value, messages: () => thread.value.messages },
  { t },
);

/** What the server refused of the first message's name or email: the first step comes back to say it. */
const refused = shallowRef<FieldErrors | null>(null);
const starting = computed(() => !key.value && (!contact.value || Boolean(refused.value)));
useRecaptcha(() => (starting.value ? '' : props.recaptchaSiteKey));

watch(key, (now) => {
  if (!now) contact.value = null;
});

async function sendMessage(draft: SupportChatDraft): Promise<void> {
  try {
    await send(draft);
  } catch (error) {
    if (!key.value && error instanceof ApiError && (error.fields?.name || error.fields?.email)) refused.value = error.fields;
    throw error;
  }
}

function started(details: Contact): void {
  contact.value = details;
  refused.value = null;
}
</script>

<template>
  <ChatStart
    v-if="starting"
    :business-name="businessName"
    :privacy-policy-url="privacyPolicyUrl"
    :lost="lost"
    :initial="contact"
    :refused="refused"
    @start="started"
  />
  <SupportChat
    v-else
    :class="['chat-conversation', { 'chat-conversation--protected': recaptchaSiteKey }]"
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
    :send="sendMessage"
    @retry="retry"
    @load-more="loadEarlier"
    @open-attachment="open"
  />
</template>

<style scoped>
/* The chat's frame has no padding of its own: the messages and the box keep off its edges, and off a phone's bar. */
.chat-conversation {
  box-sizing: border-box;
  padding: 0 12px max(12px, env(safe-area-inset-bottom));
}

/* Up to this width the conversation's column reaches the bottom right corner, and Google's badge there would cover
   the send button. */
@media (max-width: 875px) {
  .chat-conversation--protected {
    padding-bottom: max(var(--ep-recaptcha-badge-room), env(safe-area-inset-bottom));
  }
}
</style>
