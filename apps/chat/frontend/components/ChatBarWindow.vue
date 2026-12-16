<script setup lang="ts">
// The topbar's chat window, beside the pane in the chat's piece of every screen, so it outlives the bar's «⋮»: the
// conversations, the newest message first, and the one picked as the team answers it, with «Back» to the list. Closing
// it leaves the screen as it was and it opens again on the list; leaving the screen (the customer's card) closes it.
import { shallowRef, watch } from 'vue';
import { useRoute } from 'vue-router';

import { barWindowOpen } from '../lib/bar-window';
import ConversationsTable from './ConversationsTable.vue';
import ConversationWindow from './ConversationWindow.vue';

const route = useRoute();
const picked = shallowRef('');

watch(barWindowOpen, (open) => {
  if (!open) picked.value = '';
});
watch(
  () => route.path,
  () => (barWindowOpen.value = false),
);
</script>

<template>
  <ConversationWindow
    testid="chat-bar-window"
    :open="barWindowOpen"
    :conversation-id="picked"
    @close="barWindowOpen = false"
    @back="picked = ''"
  >
    <ConversationsTable
      in-window
      @open="(id) => (picked = id)"
    />
  </ConversationWindow>
</template>

