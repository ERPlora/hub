<script setup lang="ts">
// The team's window of the chat, the whole screen on a phone: a conversation as the team answers it, titled with the
// customer. Over the conversations' screen it shows the one the address names, with «Copy link» beside its close button;
// the topbar's window shows its slot (the conversations) until one is picked, and then «Back» to them. Its close button
// is the only way out, at the top: a «Close» at its foot would sit under the box where the team writes. What is written
// in each conversation is the screen's (`unsent`), so closing the window keeps it.
import { FormModal } from '@erplora/ui/components';
import { HubIcon } from '@erplora/ui/shell';
import { IonButton } from '@ionic/vue';
import { computed, shallowRef, watch } from 'vue';

import { useT } from '../../../../base/frontend/lib/translate';
import type { UnsentWriting } from '../../../../base/frontend/lib/unsent-writing';
import type { ChatWriting } from '../lib/writing';
import TeamConversation from './TeamConversation.vue';

const props = withDefaults(
  defineProps<{ open: boolean; conversationId: string; unsent: UnsentWriting<ChatWriting>; testid?: string; copyLink?: boolean }>(),
  {
    testid: 'chat-window',
    copyLink: false,
  },
);
const emit = defineEmits<{ close: []; back: [] }>();
defineSlots<{ default?: () => unknown }>();

const t = useT();
const name = shallowRef('');
watch(
  () => props.conversationId,
  () => (name.value = ''),
);
const title = computed(() => (props.conversationId && name.value) || t('chat.conversations.title'));

function onOpen(open: boolean): void {
  if (!open) emit('close');
}
</script>

<template>
  <FormModal
    class="chat-window"
    :testid="testid"
    size="lg"
    readonly
    phone-layout="fullscreen"
    :copy-link="copyLink"
    :open="open"
    :title="title"
    @update:open="onOpen"
  >
    <TeamConversation
      v-if="conversationId"
      :key="conversationId"
      :conversation-id="conversationId"
      :unsent="unsent"
      @named="(said) => (name = said)"
    >
      <template
        v-if="$slots.default"
        #lead
      >
        <ion-button
          fill="clear"
          :aria-label="t('chat.bar.back')"
          :title="t('chat.bar.back')"
          :data-testid="`${testid}-back`"
          @click="emit('back')"
        >
          <HubIcon
            slot="icon-only"
            name="ion:arrow-back-outline"
          />
        </ion-button>
      </template>
    </TeamConversation>
    <div
      v-else-if="$slots.default"
      class="chat-window__slot ion-content-scroll-host"
      :data-testid="`${testid}-list`"
    >
      <slot />
    </div>
    <template #footer>
      <span aria-hidden="true" />
    </template>
  </FormModal>
</template>

<style>
/* The conversation fills a window of a fixed height, which the thread scrolls in: a window as tall as its content would
   grow and shrink with each message. Up to the page's own height (FormModal's cap); on a phone, FormModal's whole
   screen, which this rule must not override. */
@media (min-width: 640px) {
  ion-modal.ep-form-modal.chat-window {
    --height: 720px;
  }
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
/* What the slot holds (the topbar's list) fills the window and scrolls in its own box: on a phone, where a table grows
   with its page, Ionic's infinite scroll takes this box as that page and loads the next rows at its end. */
ion-modal.ep-form-modal.chat-window .chat-window__slot {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-height: 0;
  overflow-y: auto;
}
</style>
