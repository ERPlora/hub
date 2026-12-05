<script setup lang="ts">
// The facts of a conversation in its window, one line each, as the inboxes' shared pieces lay out theirs: its customer
// card, then who it is assigned to and its status (those two, the shared pieces the window gives, with their own names).
import type { ConversationOut, LinkCustomerIn } from '../operations/conversations';
import CustomerLink from './CustomerLink.vue';

defineProps<{ conversation: ConversationOut; busy?: boolean }>();
const emit = defineEmits<{ link: [change: Omit<LinkCustomerIn, 'id' | 'conversation'>] }>();
defineSlots<{ assignee?: () => unknown; status?: () => unknown }>();
</script>

<template>
  <section class="ei-facts">
    <div
      class="ei-facts__customer"
      data-testid="email-inbox-fact-customer"
    >
      <span class="ei-facts__label">{{ $t('email_inbox.conversation.customer') }}</span>
      <CustomerLink
        :conversation="conversation"
        :busy="busy"
        @link="(change) => emit('link', change)"
      />
    </div>
    <slot name="assignee" />
    <slot name="status" />
  </section>
</template>

<style scoped>
.ei-facts {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 8px 16px;
  border: 1px solid var(--ep-border);
  border-radius: var(--ep-radius-lg);
  background: var(--ion-card-background);
}
.ei-facts__customer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  min-width: 0;
  margin: 0.35rem 0;
}
/* The same name column as the shared pieces' own lines. */
.ei-facts__label {
  min-width: 7rem;
  font-size: 0.85rem;
  font-weight: 600;
}
</style>
