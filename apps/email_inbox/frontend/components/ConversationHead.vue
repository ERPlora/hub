<script setup lang="ts">
// The top of a conversation: the contact (and their address, when the server gives it), the account, the
// chat's mark, and its «⋮» with the move between «Important» and «Other» for whoever may answer.
import { UserAvatar } from '@erplora/ui/components';
import { HubIcon, useSession } from '@erplora/ui/shell';
import { computed } from 'vue';

import type { ConversationOut, ViewName } from '../operations/conversations';
import MoveMenu from './MoveMenu.vue';

const props = defineProps<{ conversation: ConversationOut; busy?: boolean }>();
const emit = defineEmits<{ move: [change: { view: ViewName; always: boolean }] }>();

const session = useSession();
const canReply = computed(() => session.can('email_inbox.reply'));
const showAddress = computed(() => !!props.conversation.contact_address && props.conversation.contact_address !== props.conversation.display_name);
</script>

<template>
  <header class="ei-head">
    <UserAvatar
      size="lg"
      decorative
      :name="conversation.display_name"
    />
    <div class="ei-head__who">
      <p
        class="ei-head__contact"
        data-testid="email-inbox-head-contact"
      >
        <strong>{{ conversation.display_name }}</strong>
        <small v-if="showAddress">{{ conversation.contact_address }}</small>
      </p>
      <p class="ei-head__meta">
        <span
          class="ei-head__account"
          data-testid="email-inbox-head-account"
        >
          <HubIcon :name="conversation.channel === 'chat' ? 'ion:chatbubbles-outline' : 'ion:mail-outline'" />
          {{ conversation.account_address }}
        </span>
        <span
          v-if="conversation.channel === 'chat'"
          class="ei-head__chat"
          data-testid="email-inbox-chat-mark"
        >{{ $t('email_inbox.inbox.chatMark') }}</span>
      </p>
    </div>
    <MoveMenu
      v-if="canReply"
      :view="conversation.view"
      :busy="busy"
      @move="(change) => emit('move', change)"
    />
  </header>
</template>

<style scoped>
.ei-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
}
.ei-head__who {
  flex: 1 1 12rem;
  min-width: 0;
}
.ei-head__who p {
  margin: 0;
  overflow-wrap: anywhere;
}
.ei-head__contact {
  display: flex;
  flex-direction: column;
}
.ei-head__contact strong {
  font-size: 1.0625rem;
}
.ei-head__contact small,
.ei-head__meta {
  color: var(--ep-text-muted);
  font-size: 0.8125rem;
}
.ei-head__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
  margin-top: 2px;
}
.ei-head__account {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.ei-head__chat {
  padding: 0 8px;
  border-radius: var(--ep-radius-pill);
  background: var(--ep-primary-tint);
  color: var(--ep-primary-text);
  font-weight: 600;
}
</style>
