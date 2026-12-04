<script setup lang="ts">
// The facts of a conversation in its window, each under its name: its customer card, who it is assigned to and its
// status (those two, the shared inbox pieces the window gives).
import type { ConversationOut, LinkCustomerIn } from '../operations/conversations';
import CustomerLink from './CustomerLink.vue';

defineProps<{ conversation: ConversationOut; busy?: boolean }>();
const emit = defineEmits<{ link: [change: Omit<LinkCustomerIn, 'id' | 'conversation'>] }>();
defineSlots<{ assignee?: () => unknown; status?: () => unknown }>();
</script>

<template>
  <dl class="ei-facts">
    <div
      class="ei-facts__fact"
      data-testid="email-inbox-fact-customer"
    >
      <dt>{{ $t('email_inbox.conversation.customer') }}</dt>
      <dd>
        <CustomerLink
          :conversation="conversation"
          :busy="busy"
          @link="(change) => emit('link', change)"
        />
      </dd>
    </div>
    <div
      class="ei-facts__fact"
      data-testid="email-inbox-fact-assignee"
    >
      <dt>{{ $t('email_inbox.conversation.assignedTo') }}</dt>
      <dd><slot name="assignee" /></dd>
    </div>
    <div
      class="ei-facts__fact"
      data-testid="email-inbox-fact-status"
    >
      <dt>{{ $t('email_inbox.conversation.statusLabel') }}</dt>
      <dd><slot name="status" /></dd>
    </div>
  </dl>
</template>

<style scoped>
.ei-facts {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(12rem, 1fr));
  gap: 12px 24px;
  margin: 0;
  padding: 12px 16px;
  border: 1px solid var(--ep-border);
  border-radius: var(--ep-radius-lg);
  background: var(--ion-card-background);
}
.ei-facts__fact {
  min-width: 0;
}
.ei-facts dt {
  margin-bottom: 4px;
  color: var(--ep-text-muted);
  font-size: 0.8125rem;
}
.ei-facts dd {
  display: flex;
  align-items: center;
  min-height: var(--ep-touch-min);
  margin: 0;
}
@media (max-width: 640px) {
  .ei-facts__fact {
    display: grid;
    grid-template-columns: 6.5rem minmax(0, 1fr);
    align-items: center;
  }
  .ei-facts dt {
    margin: 0;
  }
}
</style>
