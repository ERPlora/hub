<script setup lang="ts">
// The email a forward carries below its text, as it leaves: who wrote it, when, its subject and to whom, then its text.
// Whoever may not see the customers' addresses reads it without them.
import { formatDateTime } from '@erplora/ui/components';
import { computed } from 'vue';

import { useLocale, useT } from '../../../../base/frontend/lib/translate';
import type { MessageAddressOut, MessageOut } from '../operations/messages';

const props = defineProps<{ message: MessageOut; zone: string | undefined; testid: string }>();

const t = useT();
const locale = useLocale();
const named = (name: string, address: string | null) => (name && address ? `${name} <${address}>` : name || address || '');
const addresses = (list: readonly MessageAddressOut[] | null) => (list ?? []).map((one) => named(one.name, one.address)).join(', ');
const sender = computed(() => named(props.message.from_name, props.message.from_address));
const to = computed(() => addresses(props.message.to));
const date = computed(() => formatDateTime(props.message.sent_at, locale.value, { timeZone: props.zone }));
const text = computed(() => [props.message.text, props.message.quoted].filter(Boolean).join('\n\n'));
</script>

<template>
  <blockquote
    class="ei-forwarded"
    :data-testid="`${testid}-forwarded`"
  >
    <p>{{ t('email_inbox.composer.forwarded') }}</p>
    <p>{{ t('email_inbox.composer.forwardedFrom', { sender }) }}</p>
    <p>{{ t('email_inbox.composer.forwardedDate', { date }) }}</p>
    <p>{{ t('email_inbox.composer.forwardedSubject', { subject: message.subject }) }}</p>
    <p v-if="to">
      {{ t('email_inbox.composer.forwardedTo', { addresses: to }) }}
    </p>
    <p class="ei-forwarded__text">
      {{ text }}
    </p>
  </blockquote>
</template>

<style scoped>
.ei-forwarded {
  margin: 4px 0 8px;
  padding: 0 0 0 12px;
  border-inline-start: 3px solid var(--ep-border);
  color: var(--ep-text-muted);
  font-size: 0.875rem;
}
.ei-forwarded p {
  margin: 0;
  overflow-wrap: anywhere;
}
.ei-forwarded p.ei-forwarded__text {
  margin-top: 8px;
  white-space: pre-wrap;
}
</style>
