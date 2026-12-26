<script setup lang="ts">
// The head of an email in its thread, sent or scheduled: who wrote it, to whom and when, with its actions (`actions`)
// beside when. In a narrow pane, when and the actions go to a line of their own and leave the names the whole width.
import { UserAvatar } from '@erplora/ui/components';

import { useT } from '../../../../base/frontend/lib/translate';

defineProps<{
  testid: string;
  name: string;
  /** Their address, when it is not their name. */
  address?: string;
  /** Where it came from, when that is not the mailbox's usual way. */
  origin?: string;
  to?: string;
  cc?: string;
  bcc?: string;
  when: string;
  /** The whole date, at a hover. */
  whole?: string;
}>();
defineSlots<{ actions?: () => unknown }>();

const t = useT();
</script>

<template>
  <header class="ei-message-head">
    <UserAvatar
      size="md"
      decorative
      :name="name"
    />
    <div class="ei-message-head__people">
      <p
        class="ei-message-head__from"
        :data-testid="`${testid}-from`"
      >
        <strong>{{ name }}</strong>
        <small v-if="address">{{ address }}</small>
      </p>
      <p
        v-if="origin"
        class="ei-message-head__origin"
        :data-testid="`${testid}-origin`"
      >
        {{ origin }}
      </p>
      <p
        v-if="to"
        class="ei-message-head__line"
        :data-testid="`${testid}-to`"
      >
        {{ t('email_inbox.thread.to', { addresses: to }) }}
      </p>
      <p
        v-if="cc"
        class="ei-message-head__line"
        :data-testid="`${testid}-cc`"
      >
        {{ t('email_inbox.thread.cc', { addresses: cc }) }}
      </p>
      <p
        v-if="bcc"
        class="ei-message-head__line"
        :data-testid="`${testid}-bcc`"
      >
        {{ t('email_inbox.thread.bcc', { addresses: bcc }) }}
      </p>
    </div>
    <span class="ei-message-head__side">
      <small
        class="ei-message-head__when"
        :data-testid="`${testid}-when`"
        :title="whole"
      >{{ when }}</small>
      <slot name="actions" />
    </span>
  </header>
</template>

<style scoped>
.ei-message-head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 4px 12px;
}
.ei-message-head__people {
  flex: 1 1 12rem;
  min-width: 0;
}
.ei-message-head__people p {
  margin: 0;
  overflow-wrap: anywhere;
}
.ei-message-head__side {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 4px;
  margin-inline-start: auto;
}
.ei-message-head__from {
  display: flex;
  flex-direction: column;
}
.ei-message-head__from small,
.ei-message-head__line,
.ei-message-head__when {
  color: var(--ep-text-muted);
  font-size: 0.8125rem;
}
.ei-message-head__origin {
  color: var(--ep-primary-text);
  font-size: 0.8125rem;
  font-weight: 600;
}
</style>
