<script setup lang="ts">
// The chat's piece that runs on every screen while a person is signed in (a background route of routes.ts): with Chat
// on in the business and the permission to answer it, the Hub rings when a customer writes, and the topbar's chat
// window lives here, beside the pane, so it outlives the bar's «⋮». It paints nothing else.
import { defineComponent } from 'vue';

import { useAppOn } from '../../../../base/frontend/lib/use-app-on';
import { useChatRing } from '../composables/useChatRing';
import ChatBarWindow from './ChatBarWindow.vue';

const on = useAppOn('chat', 'chat.reply');

const Ring = defineComponent({
  name: 'ChatRing',
  setup() {
    useChatRing();
    return () => null;
  },
});
</script>

<template>
  <span
    hidden
    data-testid="chat-entry"
  >
    <Ring v-if="on" />
  </span>
  <ChatBarWindow v-if="on" />
</template>
