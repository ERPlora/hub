<script setup lang="ts">
// Under the closed chat's notice. Its conversations are not shown, but the link of an email to stop the emails still
// works: the page reads only whether that conversation gets them and asks, as it does open.
import { InlineFeedback } from '@erplora/ui/components';
import { type ApiClient, ApiError } from '@erplora/ui/sdk';
import { IonButton } from '@ionic/vue';
import { shallowRef } from 'vue';

import { type ConversationLink, useConversationKey } from '../composables/useConversationKey';
import { useEmails } from '../composables/useEmails';
import ChatEmails from './ChatEmails.vue';

const props = defineProps<{ api: ApiClient; slug: string; link: ConversationLink }>();

const NOT_FOUND = 'chat.conversation_not_found';
const keys = useConversationKey(props.slug, props.link);
const emails = shallowRef<boolean | null>(null);
/** Why the link's key opens nothing; '' while it does. */
const lost = shallowRef('');
const failed = shallowRef<ApiError | null>(null);

function forget(error: ApiError): void {
  keys.forget();
  emails.value = null;
  lost.value = error.message;
}

const choice = useEmails(props.api, keys, {
  emails,
  chose: (value) => {
    emails.value = value;
  },
  forget,
});

async function read(): Promise<void> {
  failed.value = null;
  try {
    await keys.confirm(props.api);
    const page = await props.api.call('chat.public.messages', { key: keys.key.value, limit: 1 });
    keys.opened();
    emails.value = page.emails;
  } catch (error) {
    const refusal = error instanceof ApiError ? error : new ApiError(0, 'client_error', String(error));
    if (refusal.code === NOT_FOUND) forget(refusal);
    else failed.value = refusal;
  }
}

if (keys.stopEmails) void read();
</script>

<template>
  <InlineFeedback
    v-if="lost"
    class="ion-margin"
    tone="warning"
    role="alert"
    data-testid="chat-closed-lost"
  >
    {{ lost }}
  </InlineFeedback>
  <InlineFeedback
    v-else-if="failed"
    class="ion-margin"
    tone="danger"
    role="alert"
    data-testid="chat-closed-error"
    :heading="$t('chat.door.loadError')"
  >
    {{ failed.message }}
    <template #actions>
      <ion-button
        fill="clear"
        data-testid="chat-closed-retry"
        @click="read"
      >
        {{ $t('chat.door.retry') }}
      </ion-button>
    </template>
  </InlineFeedback>
  <ChatEmails
    :emails="emails"
    :asking="choice.asking.value"
    :pending="choice.pending.value"
    :error="choice.error.value"
    @stop="choice.stop"
    @cancel="choice.cancel"
    @resume="choice.resume"
  />
</template>
