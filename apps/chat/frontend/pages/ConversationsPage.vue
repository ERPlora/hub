<script setup lang="ts">
// Chat → Conversations: the conversations' table, searched, filtered, downloaded and kept in the address. A row opens
// its conversation in a window over the list, kept in the address (`?conversation=`), which is where the bell, the
// device's notice and the team's email open it too.
import { AppPage } from '@erplora/ui/shell';
import { shallowRef } from 'vue';

import { useAppTabs } from '../../../../base/frontend/lib/app-tabs';
import ConversationsTable from '../components/ConversationsTable.vue';
import ConversationWindow from '../components/ConversationWindow.vue';
import { useOpenConversation } from '../composables/useOpenConversation';

const tabs = useAppTabs('chat');
const { openId, open, close } = useOpenConversation();
/** The list is shut out (the app off, or no permission): no conversation opens either. */
const blocked = shallowRef(false);
</script>

<template>
  <AppPage
    :title="$t('chat.conversations.title')"
    content-layout="fill"
    :tabs="tabs"
    :tabs-label="$t('chat.conversations.title')"
  >
    <ConversationsTable
      @open="open"
      @blocked="(shut) => (blocked = shut)"
    />
    <ConversationWindow
      v-if="!blocked"
      :open="!!openId"
      :conversation-id="openId"
      copy-link
      @close="close"
    />
  </AppPage>
</template>
