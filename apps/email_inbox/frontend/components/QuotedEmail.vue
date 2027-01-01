<script setup lang="ts">
// The email the composer quotes behind «…»: the one a reply answers, with who wrote it and when; or the one a forward
// carries, as it leaves, with who wrote it, when, its subject and to whom. Then its text. Whoever may not see the
// customers' addresses reads it without them.
import { formatDateTime } from '@erplora/ui/components';
import { computed } from 'vue';

import { useLocale, useT } from '../../../../base/frontend/lib/translate';
import { threadTime } from '../lib/time';
import type { MessageAddressOut, MessageOut } from '../../../../frontend/generated/operation-types/email_inbox';

const props = withDefaults(defineProps<{ message: MessageOut; zone: string | undefined; testid: string; forward?: boolean }>(), {
  forward: false,
});

const t = useT();
const locale = useLocale();
const named = (name: string, address: string | null) => (name && address ? `${name} <${address}>` : name || address || '');
const addresses = (list: readonly MessageAddressOut[] | null) => (list ?? []).map((one) => named(one.name, one.address)).join(', ');
const sender = computed(() => named(props.message.from_name, props.message.from_address));
const to = computed(() => addresses(props.message.to));
const date = computed(() => formatDateTime(props.message.sent_at, locale.value, { timeZone: props.zone }));
const when = computed(() => threadTime(props.message.sent_at, { locale: locale.value, timeZone: props.zone }));
const text = computed(() => [props.message.text, props.message.quoted].filter(Boolean).join('\n\n'));
</script>

<template>
  <blockquote
    v-if="forward"
    class="ei-quoted"
    :data-testid="`${testid}-forwarded`"
  >
    <p>{{ t('email_inbox.composer.forwarded') }}</p>
    <p>{{ t('email_inbox.composer.forwardedFrom', { sender }) }}</p>
    <p>{{ t('email_inbox.composer.forwardedDate', { date }) }}</p>
    <p>{{ t('email_inbox.composer.forwardedSubject', { subject: message.subject }) }}</p>
    <p v-if="to">
      {{ t('email_inbox.composer.forwardedTo', { addresses: to }) }}
    </p>
    <p class="ei-quoted__text">
      {{ text }}
    </p>
  </blockquote>
  <blockquote
    v-else
    class="ei-quoted"
    :data-testid="`${testid}-quote`"
  >
    <small>{{ message.from_name || message.from_address }} · {{ when }}</small>
    <p class="ei-quoted__text">
      {{ message.text }}
    </p>
  </blockquote>
</template>

<style scoped>
.ei-quoted {
  margin: 4px 0 8px;
  padding: 0 0 0 12px;
  border-inline-start: 3px solid var(--ep-border);
  color: var(--ep-text-muted);
  font-size: 0.875rem;
}
.ei-quoted p {
  margin: 0;
}
.ei-quoted p.ei-quoted__text {
  margin-top: 4px;
  white-space: pre-wrap;
}
</style>
