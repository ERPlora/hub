<script setup lang="ts">
// The topbar's chat window, beside the pane in the chat's piece of every screen, so it outlives the bar's «⋮»: open while
// the address of the screen in view says so, with the conversations, the newest message first, or the one it names as
// the team answers it, with «Back» to the list. Closing it leaves the screen as it was; leaving the screen (the
// customer's card) takes it away with that screen's address. What is written in a conversation stays while the Hub is
// open, through «Back» and closing the window, and the browser asks before the page goes with it.
import { useAskBeforeUnload } from '@erplora/ui/shell';

import { useUnsentWriting } from '../../../../base/frontend/lib/unsent-writing';
import { useBarWindow } from '../lib/bar-window';
import { chatWriting } from '../lib/writing';
import ConversationsTable from './ConversationsTable.vue';
import ConversationWindow from './ConversationWindow.vue';

const { open, picked, pick, back, close } = useBarWindow();
const unsent = useUnsentWriting(chatWriting);
useAskBeforeUnload(unsent.held);
</script>

<template>
  <ConversationWindow
    testid="chat-bar-window"
    :open="open"
    :conversation-id="picked"
    :unsent="unsent"
    @close="close"
    @back="back"
  >
    <ConversationsTable
      in-window
      @open="pick"
    />
  </ConversationWindow>
</template>
