<script setup lang="ts">
// One message of the chat page: the customer's own on the right in the website's main colour, the business's on the left
// on its surface, with who answered on the first of a row. Its photos and videos are shown in place, and any other file
// (or one that does not load) is a link with its name and size; the web addresses of its text are links.
import { computed, reactive } from 'vue';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import {
  attachmentKind,
  type AttachmentKind,
  formatFileSize,
  type SupportChatAttachment,
  type SupportChatMessage,
  textParts,
  timeLabel,
} from '../lib/ui-parts';

const props = defineProps<{
  message: SupportChatMessage;
  /** The first of a row of the same person: the one that says who it is. */
  first: boolean;
  /** Who answers when a message does not carry the name of the person. */
  agentName: string;
  attachmentUrl: (attachment: SupportChatAttachment) => string;
}>();
const emit = defineEmits<{ openAttachment: [attachment: SupportChatAttachment, event: MouseEvent] }>();

const { t, locale } = useBaseI18n();
const mine = computed(() => props.message.author === 'customer');
const author = computed(() => props.message.author_name.trim() || props.agentName);
const parts = computed(() => textParts(props.message.text));
/** The photos and videos the browser could not load. */
const unloaded = reactive(new Set<string>());

function shownAs(attachment: SupportChatAttachment): AttachmentKind {
  return unloaded.has(attachment.id) ? 'file' : attachmentKind(attachment.content_type);
}
</script>

<template>
  <article
    :class="['d-flex mb-2', mine ? 'justify-content-end' : 'justify-content-start']"
    :data-author="message.author"
    data-testid="support-chat-message"
  >
    <div :class="['chat-bubble rounded-4 px-3 py-2', mine ? 'text-bg-primary' : 'bg-body-tertiary border']">
      <p
        v-if="first && !mine"
        class="small fw-semibold mb-1"
        data-testid="support-chat-author"
      >
        {{ author }}
      </p>
      <span
        v-else
        class="visually-hidden"
      >{{ mine ? t('supportChat.you') : author }}</span>
      <template
        v-for="attachment in message.attachments"
        :key="attachment.id"
      >
        <a
          v-if="shownAs(attachment) === 'image'"
          class="d-block mb-1"
          target="_blank"
          rel="noopener noreferrer"
          data-testid="support-chat-image"
          :href="attachmentUrl(attachment)"
          @click="emit('openAttachment', attachment, $event)"
        >
          <img
            class="chat-bubble__media rounded-3"
            loading="lazy"
            decoding="async"
            :src="attachmentUrl(attachment)"
            :alt="attachment.name"
            @error="unloaded.add(attachment.id)"
          >
        </a>
        <video
          v-else-if="shownAs(attachment) === 'video'"
          class="chat-bubble__media d-block rounded-3 mb-1"
          controls
          playsinline
          preload="metadata"
          data-testid="support-chat-video"
          :src="attachmentUrl(attachment)"
          :aria-label="attachment.name"
          @error="unloaded.add(attachment.id)"
        />
        <a
          v-else
          class="d-flex align-items-center gap-2 mb-1 text-reset"
          target="_blank"
          rel="noopener noreferrer"
          data-testid="support-chat-file"
          :href="attachmentUrl(attachment)"
          @click="emit('openAttachment', attachment, $event)"
        >
          <span
            class="chat-icon chat-icon-file"
            aria-hidden="true"
          />
          <span class="text-truncate">{{ attachment.name }}</span>
          <span class="small opacity-75 text-nowrap">{{ formatFileSize(attachment.size, locale) }}</span>
        </a>
      </template>
      <p
        v-if="message.text"
        class="chat-bubble__text mb-0"
        data-testid="support-chat-text"
      >
        <template
          v-for="(part, index) in parts"
          :key="index"
        >
          <a
            v-if="part.href"
            class="text-reset"
            :href="part.href"
            target="_blank"
            rel="noopener noreferrer"
          >{{ part.text }}</a>
          <template v-else>
            {{ part.text }}
          </template>
        </template>
      </p>
      <p class="small text-end opacity-75 mb-0">
        <time :datetime="message.created_at">{{ timeLabel(message.created_at, locale) }}</time>
      </p>
    </div>
  </article>
</template>
