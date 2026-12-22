<script setup lang="ts">
// Where the customer writes on the chat page: a text, files or both, sent in one go with the send button (its icon alone)
// or Enter on a keyboard (on a touch screen Enter is a new line, as messaging apps do). What is written leaves the box only
// once the server kept it; a refusal says why above it and leaves everything as it was, to send it again. The limits and
// the words are the support chat's own (`ui-parts`); what the page asks with the message goes in `fields`, above.
import { ApiError } from '@erplora/ui/sdk';
import { computed, onBeforeUnmount, shallowRef, useTemplateRef, watch } from 'vue';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import {
  base64Of,
  enterSends,
  formatFileSize,
  MAX_BYTES,
  MAX_FILES,
  type Refusal,
  type SupportChatDraft,
  takeFiles,
  touchScreen,
} from '../lib/ui-parts';

const props = defineProps<{
  /** Resolves once the message is kept; rejects with why it was not; resolves `false` when the page held it back and
   *  says why itself. */
  send: (draft: SupportChatDraft) => Promise<unknown>;
  /** While `false`, nothing leaves and what is written waits: the page says why in `fields`. */
  canSend: boolean;
}>();
const emit = defineEmits<{ sent: [] }>();

const MAX_TEXT = 10_000;

interface HeldFile {
  id: number;
  file: File;
  /** A picture's own address before it goes; '' for any other file. */
  preview: string;
}

class UnreadableFile extends Error {}

const { t, locale } = useBaseI18n();
const field = useTemplateRef<HTMLTextAreaElement>('field');
const picker = useTemplateRef<HTMLInputElement>('picker');
const text = shallowRef('');
const held = shallowRef<HeldFile[]>([]);
const refusal = shallowRef<Refusal | null>(null);
const failure = shallowRef('');
// Why the last one did not leave is about what it said: writing or attaching something else takes it away.
watch([text, held], () => (failure.value = ''));
const sending = shallowRef(false);
let lastId = 0;

const sendable = computed(() => props.canSend && !sending.value && (text.value.trim() !== '' || held.value.length > 0));
const limit = computed(() => {
  if (!refusal.value) return '';
  const { key, name } = refusal.value;
  return t(`supportChat.${key}`, { name, count: MAX_FILES, size: formatFileSize(MAX_BYTES, locale.value) });
});
const sendLabel = computed(() => t(sending.value ? 'supportChat.sending' : 'supportChat.send'));

function letGo(files: readonly HeldFile[]): void {
  for (const { preview } of files) if (preview) URL.revokeObjectURL(preview);
}

function picked(): void {
  const input = picker.value;
  if (!input) return;
  const result = takeFiles([...(input.files ?? [])], held.value.map(({ file }) => file));
  refusal.value = result.refusal;
  const added = result.taken.map((file) => {
    lastId += 1;
    return { id: lastId, file, preview: file.type.startsWith('image/') ? URL.createObjectURL(file) : '' };
  });
  held.value = [...held.value, ...added];
  input.value = '';
}

function remove(gone: HeldFile): void {
  letGo([gone]);
  held.value = held.value.filter((file) => file !== gone);
  refusal.value = null;
  field.value?.focus();
}

onBeforeUnmount(() => letGo(held.value));

async function draft(): Promise<SupportChatDraft> {
  const attachments = await Promise.all(
    held.value.map(async ({ file }) => {
      const data = await base64Of(file).catch(() => {
        throw new UnreadableFile(t('supportChat.unreadable', { name: file.name }));
      });
      return { name: file.name, content_type: file.type || 'application/octet-stream', data };
    }),
  );
  return { text: text.value.trim(), attachments };
}

function whyNot(reason: unknown): string {
  if (reason instanceof UnreadableFile || reason instanceof ApiError) return reason.message;
  console.error('chat page: the message did not leave', reason);
  return t('supportChat.sendFailed');
}

async function submit(): Promise<void> {
  if (!sendable.value) return;
  sending.value = true;
  refusal.value = null;
  failure.value = '';
  try {
    if ((await props.send(await draft())) === false) return;
    letGo(held.value);
    held.value = [];
    text.value = '';
    emit('sent');
    // On a touch screen the keyboard closed on sending, and would open again with the cursor in the box.
    if (!touchScreen()) field.value?.focus();
  } catch (reason) {
    failure.value = whyNot(reason);
  } finally {
    sending.value = false;
  }
}

function keydown(event: KeyboardEvent): void {
  if (!enterSends(event)) return;
  event.preventDefault();
  void submit();
}
</script>

<template>
  <form
    class="chat-box"
    novalidate
    @submit.prevent="submit"
  >
    <slot name="fields" />
    <p
      v-if="failure"
      class="alert alert-danger small py-2 mb-2"
      role="alert"
      data-testid="support-chat-send-failed"
    >
      {{ failure }}
    </p>
    <p
      v-if="limit"
      class="alert alert-warning small py-2 mb-2"
      role="status"
      data-testid="support-chat-limit"
    >
      {{ limit }}
    </p>
    <ul
      v-if="held.length"
      class="list-unstyled d-flex flex-wrap gap-2 mb-2"
    >
      <li
        v-for="item in held"
        :key="item.id"
        class="d-flex align-items-center gap-2 border rounded-3 ps-2 pe-1 py-1 small chat-box__file"
        data-testid="support-chat-draft-file"
      >
        <img
          v-if="item.preview"
          class="chat-box__thumb rounded"
          :src="item.preview"
          alt=""
        >
        <span class="text-truncate">{{ item.file.name }}</span>
        <button
          type="button"
          class="btn-close chat-box__remove"
          data-testid="support-chat-draft-remove"
          :aria-label="t('supportChat.remove', { name: item.file.name })"
          :title="t('supportChat.remove', { name: item.file.name })"
          @click="remove(item)"
        />
      </li>
    </ul>
    <div class="d-flex align-items-end gap-2">
      <button
        type="button"
        class="btn btn-outline-secondary chat-box__button"
        data-testid="support-chat-attach"
        :aria-label="t('supportChat.attach')"
        :title="t('supportChat.attach')"
        @click="picker?.click()"
      >
        <span
          class="ws-icon chat-icon-attach"
          aria-hidden="true"
        />
      </button>
      <input
        ref="picker"
        class="d-none"
        type="file"
        multiple
        data-testid="support-chat-attach-input"
        @change="picked"
      >
      <div
        class="flex-grow-1"
        data-testid="support-chat-input"
      >
        <textarea
          ref="field"
          v-model="text"
          class="form-control chat-box__field"
          name="support-message"
          rows="1"
          :maxlength="MAX_TEXT"
          :placeholder="t('supportChat.placeholder')"
          :aria-label="t('supportChat.placeholder')"
          @keydown="keydown"
        />
      </div>
      <button
        type="submit"
        class="btn btn-primary chat-box__button"
        data-testid="support-chat-send"
        :disabled="!sendable"
        :aria-label="sendLabel"
        :title="sendLabel"
      >
        <span
          v-if="sending"
          class="spinner-border spinner-border-sm"
          aria-hidden="true"
        />
        <span
          v-else
          class="ws-icon chat-icon-send"
          aria-hidden="true"
        />
      </button>
    </div>
  </form>
</template>
