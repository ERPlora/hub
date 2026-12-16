<script setup lang="ts">
// Under the conversation: whether the customer gets each answer of the team by email, with «Get them again» once they
// stopped them. The link to stop them opens a question, and nothing changes until the customer confirms it. A choice
// that could not be kept says why above the question or the line.
import { ConfirmDialog, InlineFeedback } from '@erplora/ui/components';
import type { ApiError } from '@erplora/ui/sdk';
import { IonButton, IonSpinner, IonText } from '@ionic/vue';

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
    class="ion-margin-horizontal"
    tone="danger"
    role="alert"
    data-testid="chat-emails-error"
  >
    {{ error.message }}
  </InlineFeedback>
  <ion-text
    v-if="emails !== null"
    color="medium"
  >
    <p
      class="ion-display-flex ion-flex-wrap ion-justify-content-center ion-align-items-center ion-text-center ion-no-margin ion-padding-horizontal"
      data-testid="chat-emails"
    >
      <small>{{ emails ? $t('chat.emails.on') : $t('chat.emails.off') }}</small>
      <ion-button
        v-if="!emails"
        fill="clear"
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
  </ion-text>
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
