<script setup lang="ts">
// «Reply» in a conversation: from the account with the person's name, to the address the email asks for (the server
// puts it), «Cc» if wanted, the text and the files. The email's key is kept until the Hub takes it, so sending again
// after a refusal (even with the text retouched) never sends it twice.
import { InlineFeedback } from '@erplora/ui/components';
import { type ApiError, useCommand } from '@erplora/ui/sdk';
import { HubIcon, useSession } from '@erplora/ui/shell';
import { IonButton, IonInput, IonTextarea } from '@ionic/vue';
import { computed, ref, watch } from 'vue';

import { useAssistantDraft } from '../composables/useAssistantDraft';
import { useAttachments } from '../composables/useAttachments';
import { useT } from '../../../../base/frontend/lib/translate';
import { addressList } from '../../../../base/frontend/lib/addresses';
import type { ConversationOut } from '../operations/conversations';
import AttachButton from './AttachButton.vue';
import PickedFiles from './PickedFiles.vue';

const props = defineProps<{ conversation: ConversationOut }>();
const emit = defineEmits<{ dirty: [holding: boolean]; assist: []; sending: [now: boolean] }>();

const t = useT();
const session = useSession();
const send = useCommand('email_inbox.message.send');
const files = useAttachments();
const assistant = useAssistantDraft();
const text = ref('');
const cc = ref('');
const showCc = ref(false);
const failure = ref<ApiError | null>(null);
let key = crypto.randomUUID();

const holding = computed(() => text.value.trim() !== '' || cc.value.trim() !== '' || files.files.value.length > 0);
const ready = computed(() => (text.value.trim() !== '' || files.files.value.length > 0) && !send.pending.value);
watch(holding, (now) => emit('dirty', now));
watch(send.pending, (now) => emit('sending', now));

async function submit(): Promise<void> {
  if (!ready.value) return;
  failure.value = null;
  try {
    const attachments = await files.payload();
    await send.run({ conversation_id: props.conversation.id, text: text.value, cc: addressList(cc.value), attachments, send_key: key });
  } catch (error) {
    failure.value = error as ApiError;
    return;
  }
  key = crypto.randomUUID();
  text.value = '';
  cc.value = '';
  showCc.value = false;
  files.clear();
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
    event.preventDefault();
    void submit();
  }
}
</script>

<template>
  <div
    class="ei-reply"
    data-testid="email-inbox-reply"
  >
    <p class="ei-reply__route">
      <span data-testid="email-inbox-reply-from">{{ t('email_inbox.composer.from', { name: session.user.value?.label ?? '', address: conversation.account_address }) }}</span>
      <span data-testid="email-inbox-reply-to">{{ t('email_inbox.composer.to', { address: conversation.contact_address || conversation.display_name }) }}</span>
      <ion-button
        v-if="!showCc"
        fill="clear"
        size="small"
        class="ei-reply__cc-toggle"
        data-testid="email-inbox-reply-cc-toggle"
        @click="showCc = true"
      >
        {{ t('email_inbox.composer.cc') }}
      </ion-button>
    </p>
    <ion-input
      v-if="showCc"
      v-model="cc"
      mode="md"
      fill="outline"
      label-placement="floating"
      inputmode="email"
      data-testid="email-inbox-reply-cc"
      :label="t('email_inbox.composer.cc')"
      :helper-text="t('email_inbox.composer.ccHint')"
    />
    <ion-textarea
      v-model="text"
      mode="md"
      fill="outline"
      label-placement="floating"
      auto-grow
      :rows="2"
      data-testid="email-inbox-reply-text"
      :label="t('email_inbox.composer.text')"
      @keydown="onKeydown"
    />
    <PickedFiles
      testid="email-inbox-reply"
      :files="files.files.value"
      @remove="files.remove"
    />
    <InlineFeedback
      v-if="failure"
      tone="danger"
      data-testid="email-inbox-reply-error"
      :heading="t('email_inbox.composer.sendError')"
    >
      {{ failure.message }}
    </InlineFeedback>
    <div class="ei-reply__bar">
      <AttachButton
        testid="email-inbox-reply"
        :disabled="send.pending.value"
        @pick="files.add"
      />
      <ion-button
        v-if="assistant.allowed.value"
        fill="clear"
        class="ei-reply__assist"
        data-testid="email-inbox-reply-assist"
        :aria-label="t('email_inbox.composer.assist')"
        :title="t('email_inbox.composer.assist')"
        @click="emit('assist')"
      >
        <HubIcon
          slot="icon-only"
          name="ion:sparkles-outline"
        />
      </ion-button>
      <span class="ei-reply__spacer" />
      <ion-button
        class="ei-reply__send"
        data-testid="email-inbox-reply-send"
        :disabled="!ready"
        :aria-label="t('email_inbox.composer.send')"
        :title="t('email_inbox.composer.send')"
        @click="submit"
      >
        <HubIcon
          slot="icon-only"
          name="ion:send"
        />
      </ion-button>
    </div>
  </div>
</template>

<style scoped>
.ei-reply {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.ei-reply__route {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 16px;
  margin: 0;
  color: var(--ep-text-muted);
  font-size: 0.8125rem;
  overflow-wrap: anywhere;
}
.ei-reply__cc-toggle {
  margin: 0;
  min-height: var(--ep-touch-min);
}
.ei-reply__bar {
  display: flex;
  align-items: center;
  gap: 8px;
}
.ei-reply__spacer {
  flex: 1;
}
.ei-reply__assist {
  min-height: var(--ep-touch-min);
  margin: 0;
}
.ei-reply__send {
  min-width: var(--ep-touch-min);
  min-height: var(--ep-touch-min);
}
</style>
