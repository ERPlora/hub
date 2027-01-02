<script setup lang="ts">
// The top of a conversation: the contact (and their address, when the server gives it), the account and, for whoever
// may answer, Reply, Reply all and Forward of its last email and its «⋮» with the move between «Important» and «Other».
import { UserAvatar } from '@erplora/ui/components';
import { HubIcon, useSession } from '@erplora/ui/shell';
import { computed } from 'vue';

import type { ConversationListIn, ConversationOut } from '../../../../frontend/generated/operation-types/email_inbox';
import MessageActions from './MessageActions.vue';
import MoveMenu from './MoveMenu.vue';

const props = defineProps<{ conversation: ConversationOut; busy?: boolean }>();
const emit = defineEmits<{
  move: [change: { view: NonNullable<ConversationListIn['view']>; always: boolean }];
  answer: [mode: 'reply' | 'replyAll' | 'forward'];
}>();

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
          <HubIcon name="ion:mail-outline" />
          <span>{{ conversation.account_address }}</span>
        </span>
      </p>
    </div>
    <span
      v-if="canReply"
      class="ei-head__actions"
    >
      <MessageActions
        testid="email-inbox-head"
        :can-move="false"
        :busy="busy"
        @answer="(mode) => emit('answer', mode)"
      />
      <MoveMenu
        :view="conversation.view"
        :busy="busy"
        @move="(change) => emit('move', change)"
      />
    </span>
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
.ei-head__actions {
  display: inline-flex;
  flex: none;
  align-items: center;
  margin-inline-start: auto;
}
.ei-head__who p {
  margin: 0;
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
.ei-head__account,
.ei-head__account > span {
  min-width: 0;
}
.ei-head__account {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
</style>
