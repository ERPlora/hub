<script setup lang="ts">
// Under the conversation: whether the customer gets each answer of the team by email, with «Get them again» once they
// stopped them. The link to stop them opens a question, and nothing changes until the customer confirms it. A choice
// that could not be kept says why above the question or the line.
import { ConfirmDialog, InlineFeedback } from '@erplora/ui/components';
import type { ApiError } from '@erplora/ui/sdk';
import { IonButton, IonSpinner } from '@ionic/vue';

defineProps<{
  /** Whether the customer gets the emails; null until the conversation says. */
  emails: boolean | null;
  /** The link to stop them was opened and the customer has not answered. */
  asking: boolean;
  pending: boolean;
  error: ApiError | null;
}>();
const emit = defineEmits<{ stop: []; cancel: []; resume: [] }>();
</script>

<template>
  <InlineFeedback
    v-if="error && !asking"
    class="chat-emails__error"
    tone="danger"
    role="alert"
    data-testid="chat-emails-error"
  >
    {{ error.message }}
  </InlineFeedback>
  <p
    v-if="emails !== null"
    class="chat-emails"
    data-testid="chat-emails"
  >
    <span>{{ emails ? $t('chat.emails.on') : $t('chat.emails.off') }}</span>
    <ion-button
      v-if="!emails"
      fill="clear"
      size="small"
      data-testid="chat-emails-resume"
      :disabled="pending"
      @click="emit('resume')"
    >
      <ion-spinner
        v-if="pending"
        slot="start"
        name="crescent"
        aria-hidden="true"
      />
      {{ $t('chat.emails.resume') }}
    </ion-button>
  </p>
  <ConfirmDialog
    :open="asking"
    testid="chat-emails-ask"
    tone="primary"
    :title="$t('chat.emails.ask')"
    :confirm-label="$t('chat.emails.stop')"
    :cancel-label="$t('chat.emails.cancel')"
    :pending="pending"
    :error="asking ? error : null"
    @confirm="emit('stop')"
    @cancel="emit('cancel')"
  />
</template>

<style scoped>
.chat-emails {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 0 4px;
  margin: 0;
  padding: 4px 16px 8px;
  color: var(--ep-text-muted);
  font-size: 0.8125rem;
  line-height: 1.5;
  text-align: center;
}
.chat-emails ion-button {
  margin: 0;
  min-height: var(--ep-touch-min, 44px);
}
.chat-emails__error {
  margin: 0 12px 4px;
}
</style>
