<script setup lang="ts">
// What the first message of a conversation carries above the box: the customer's email, without an account nor a code,
// sent with the message. What it lacks is said under it. The hidden field is the one a person leaves empty and a robot
// fills. A personal link that opens nothing is said above, with what it takes to start another conversation; so is where
// the link of an email's conversation went, after a message with an email that already has its conversation.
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
const emailId = useId();
const errorId = useId();
const trapId = useId();
</script>

<template>
  <div
    class="mb-2"
    data-testid="chat-start"
  >
    <p
      v-if="lost"
      class="alert alert-warning small py-2 mb-2"
      role="alert"
      data-testid="chat-start-lost"
    >
      {{ lost }}
    </p>
    <p
      v-if="emailed"
      class="alert alert-success small py-2 mb-2"
      role="status"
      data-testid="chat-start-emailed"
    >
      {{ $t('chat.start.emailed', { email: emailed }) }}
    </p>
    <div class="form-floating">
      <input
        :id="emailId"
        v-model="email"
        :class="['form-control', { 'is-invalid': !!error }]"
        type="email"
        autocomplete="email"
        inputmode="email"
        name="email"
        placeholder=" "
        maxlength="254"
        data-testid="chat-start-email"
        :aria-invalid="error ? 'true' : undefined"
        :aria-describedby="error ? errorId : undefined"
      >
      <label :for="emailId">{{ $t('chat.start.email') }}</label>
      <div
        v-if="error"
        :id="errorId"
        class="invalid-feedback"
      >
        {{ error }}
      </div>
    </div>
    <div
      class="visually-hidden"
      aria-hidden="true"
      data-testid="chat-start-trap"
    >
      <label :for="trapId">{{ $t('chat.start.website') }}</label>
      <input
        :id="trapId"
        v-model="website"
        data-testid="chat-start-trap-input"
        name="website"
        type="text"
        tabindex="-1"
        autocomplete="off"
      >
    </div>
  </div>
</template>
