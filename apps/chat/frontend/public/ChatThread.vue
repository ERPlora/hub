<script setup lang="ts">
// The conversation of the chat page, oldest first, by days, in the website's Bootstrap: it takes the height the card
// leaves it and scrolls inside, following its end as messages arrive until the customer goes up to read, and earlier
// messages come in above without moving what is read (the support chat's own rules, `ui-parts`).
import { computed, useTemplateRef } from 'vue';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import {
  dayLabel,
  type SupportChatAttachment,
  type SupportChatMessage,
  threadDays,
  useThreadScroll,
} from '../lib/ui-parts';
import ChatBubble from './ChatBubble.vue';

const props = defineProps<{
  /** Oldest first. */
  messages: readonly SupportChatMessage[];
  /** The first messages, or earlier ones, are on their way. */
  loading: boolean;
  /** The last load failed; what was there stays. */
  failed: boolean;
  hasMore: boolean;
  /** The conversation's name, for a screen reader. */
  label: string;
  emptyHeading: string;
  agentName: string;
  attachmentUrl: (attachment: SupportChatAttachment) => string;
}>();
const emit = defineEmits<{
  retry: [];
  loadMore: [];
  openAttachment: [attachment: SupportChatAttachment, event: MouseEvent];
}>();

const { t, locale } = useBaseI18n();
const log = useTemplateRef<HTMLElement>('log');
const content = useTemplateRef<HTMLElement>('content');
const { stick } = useThreadScroll(log, content, () => props.messages.map((message) => message.id));

const days = computed(() => {
  const words = { locale: locale.value, today: t('supportChat.today'), yesterday: t('supportChat.yesterday') };
  return threadDays(props.messages).map((day) => ({ ...day, label: dayLabel(day.date, new Date(), words) }));
});

/** Goes to the end and follows it: the customer just sent a message. */
defineExpose({ stick });
</script>

<template>
  <div
    ref="log"
    class="chat-thread px-3 py-2"
    role="log"
    aria-live="polite"
    tabindex="0"
    data-testid="support-chat"
    :aria-busy="loading"
    :aria-label="label"
  >
    <div ref="content">
      <p
        v-if="!messages.length && loading"
        class="text-center text-body-secondary my-5"
        role="status"
        data-testid="support-chat-loading"
      >
        <span
          class="spinner-border spinner-border-sm me-2"
          aria-hidden="true"
        />{{ t('supportChat.loading') }}
      </p>
      <div
        v-else-if="!messages.length && !failed"
        class="text-center text-body-secondary my-5"
        data-testid="support-chat-empty"
      >
        <span
          class="chat-icon chat-icon-chat display-6 d-block mx-auto mb-2"
          aria-hidden="true"
        />
        <p class="h5 text-body mb-0">
          {{ emptyHeading }}
        </p>
      </div>
      <div
        v-if="failed && !loading"
        class="alert alert-danger d-flex flex-wrap align-items-center gap-2 py-2"
        role="alert"
        data-testid="support-chat-failed"
      >
        <span class="flex-grow-1">{{ t('supportChat.failed') }}</span>
        <button
          type="button"
          class="btn btn-sm btn-outline-danger"
          data-testid="support-chat-retry"
          @click="emit('retry')"
        >
          {{ t('supportChat.retry') }}
        </button>
      </div>
      <p
        v-if="hasMore"
        class="text-center mb-2"
      >
        <button
          type="button"
          class="btn btn-link btn-sm"
          data-testid="support-chat-earlier"
          :disabled="loading"
          @click="emit('loadMore')"
        >
          {{ t('supportChat.earlier') }}
        </button>
      </p>
      <template
        v-for="day in days"
        :key="day.key"
      >
        <p
          class="text-center small text-body-secondary my-2"
          data-testid="support-chat-day"
        >
          {{ day.label }}
        </p>
        <ChatBubble
          v-for="item in day.items"
          :key="item.message.id"
          :message="item.message"
          :first="item.first"
          :agent-name="agentName"
          :attachment-url="attachmentUrl"
          @open-attachment="(attachment, event) => emit('openAttachment', attachment, event)"
        />
      </template>
    </div>
  </div>
</template>
