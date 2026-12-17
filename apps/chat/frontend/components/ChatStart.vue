<script setup lang="ts">
// What the first message of a conversation carries above the box: the customer's email, without an account nor a code,
// sent with the message. What it lacks is said under it. The hidden field is the one a person leaves empty and a robot
// fills. A personal link that opens nothing is said above, with what it takes to start another conversation; so is where
// the link of an email's conversation went, after a message with an email that already has its conversation.
import { InlineFeedback } from '@erplora/ui/components';
import { IonInput } from '@ionic/vue';
import { useId } from 'vue';

defineProps<{
  /** What the email lacks, in the page's or the server's words; '' when nothing. */
  error: string;
  /** Why the conversation this browser had opens nothing; '' when it does. */
  lost: string;
  /** The email the link of its conversation went to, after a message with it; '' when none did. */
  emailed: string;
}>();
const email = defineModel<string>('email', { required: true });
const website = defineModel<string>('website', { required: true });
const trapId = useId();

function typed(value: unknown): void {
  email.value = value === null || value === undefined ? '' : String(value);
}
</script>

<template>
  <div
    class="chat-start"
    data-testid="chat-start"
  >
    <InlineFeedback
      v-if="lost"
      tone="warning"
      role="alert"
      data-testid="chat-start-lost"
    >
      {{ lost }}
    </InlineFeedback>
    <InlineFeedback
      v-if="emailed"
      tone="success"
      role="status"
      data-testid="chat-start-emailed"
    >
      {{ $t('chat.start.emailed', { email: emailed }) }}
    </InlineFeedback>
    <ion-input
      data-testid="chat-start-email"
      type="email"
      autocomplete="email"
      inputmode="email"
      label-placement="floating"
      fill="outline"
      mode="md"
      name="email"
      :value="email"
      :label="$t('chat.start.email')"
      :maxlength="254"
      :error-text="error"
      :class="{ 'ion-invalid': !!error, 'ion-touched': !!error }"
      @ion-input="typed($event.detail.value)"
    />
    <div
      class="chat-start__trap"
      data-testid="chat-start-trap"
      aria-hidden="true"
      hidden
    >
      <label :for="trapId">{{ $t('chat.start.website') }}</label>
      <input
        :id="trapId"
        v-model="website"
        data-testid="chat-start-trap-input"
        name="website"
        type="text"
        :tabindex="-1"
        autocomplete="off"
      >
    </div>
  </div>
</template>

<style scoped>
.chat-start {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.chat-start__trap {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
</style>
