<script setup lang="ts">
// Under the conversation: whether the customer gets each answer of the team by email, with «Get them again» once they
// stopped them. The link to stop them asks in place, with the keyboard on the answer, and nothing changes until the
// customer confirms it. A choice that could not be kept says why inside the question, or above the line.
import type { ApiError } from '@erplora/ui/sdk';
import { nextTick, useTemplateRef, watch } from 'vue';

const props = defineProps<{
  /** Whether the customer gets the emails; null until the conversation says. */
  emails: boolean | null;
  /** The link to stop them was opened and the customer has not answered. */
  asking: boolean;
  pending: boolean;
  error: ApiError | null;
}>();
const emit = defineEmits<{ stop: []; cancel: []; resume: [] }>();

const answer = useTemplateRef<HTMLButtonElement>('answer');

watch(
  () => props.asking,
  async (asking) => {
    if (!asking) return;
    await nextTick();
    answer.value?.focus();
  },
  { immediate: true },
);
</script>

<template>
  <div class="small text-center">
    <div
      v-if="asking"
      class="alert alert-secondary py-2 mb-2"
      role="alertdialog"
      data-testid="chat-emails-ask"
      :aria-label="$t('chat.emails.ask')"
    >
      <p class="mb-2">
        {{ $t('chat.emails.ask') }}
      </p>
      <p
        v-if="error"
        class="text-danger mb-2"
        role="alert"
      >
        {{ error.message }}
      </p>
      <div class="d-flex flex-wrap justify-content-center gap-2">
        <button
          ref="answer"
          type="button"
          class="btn btn-sm btn-primary"
          data-testid="chat-emails-ask-submit"
          :disabled="pending"
          @click="emit('stop')"
        >
          {{ $t('chat.emails.stop') }}
        </button>
        <button
          type="button"
          class="btn btn-sm btn-outline-secondary"
          data-testid="chat-emails-ask-cancel"
          @click="emit('cancel')"
        >
          {{ $t('chat.emails.cancel') }}
        </button>
      </div>
    </div>
    <p
      v-else-if="error"
      class="alert alert-danger py-2 mb-2"
      role="alert"
      data-testid="chat-emails-error"
    >
      {{ error.message }}
    </p>
    <p
      v-if="emails !== null"
      class="text-body-secondary mb-0"
      data-testid="chat-emails"
    >
      {{ emails ? $t('chat.emails.on') : $t('chat.emails.off') }}
      <button
        v-if="!emails"
        type="button"
        class="btn btn-link btn-sm p-0 align-baseline"
        data-testid="chat-emails-resume"
        :disabled="pending"
        @click="emit('resume')"
      >
        {{ $t('chat.emails.resume') }}
      </button>
    </p>
  </div>
</template>
