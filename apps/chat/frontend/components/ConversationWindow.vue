<script setup lang="ts">
// The window over the conversations' list with the conversation the address names, as the team answers it: titled with
// the customer, with «Copy link» beside its close button, the whole screen on a phone. Its close button is the only way
// out, at the top: a «Close» at its foot would sit under the box where the team writes.
import { FormModal } from '@erplora/ui/components';
import { computed, shallowRef, watch } from 'vue';

import { useT } from '../../../../base/frontend/lib/translate';
import TeamConversation from './TeamConversation.vue';

const props = defineProps<{ conversationId: string }>();
const emit = defineEmits<{ close: [] }>();

const t = useT();
const name = shallowRef('');
watch(
  () => props.conversationId,
  () => (name.value = ''),
);
const title = computed(() => name.value || t('chat.conversations.title'));

function onOpen(open: boolean): void {
  if (!open) emit('close');
}
</script>

<template>
  <FormModal
    class="chat-window"
    testid="chat-window"
    size="lg"
    readonly
    phone-layout="fullscreen"
    copy-link
    :open="!!conversationId"
    :title="title"
    @update:open="onOpen"
  >
    <TeamConversation
      v-if="conversationId"
      :key="conversationId"
      :conversation-id="conversationId"
      @named="(said) => (name = said)"
    />
    <template #footer>
      <span aria-hidden="true" />
    </template>
  </FormModal>
</template>

<style>
/* The conversation fills a window of a fixed height, which the thread scrolls in: a window as tall as its content would
   grow and shrink with each message. Up to the page's own height (FormModal's cap); on a phone, the whole screen. */
ion-modal.ep-form-modal.chat-window {
  --height: 720px;
}
ion-modal.ep-form-modal.chat-window :is(.ion-delegate-host, .ep-form-modal__content, .ep-form-modal__form, .ep-form-modal__body) {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-height: 0;
}
ion-modal.ep-form-modal.chat-window .ep-form-modal__body {
  overflow: hidden;
  padding-bottom: 0;
}
</style>
