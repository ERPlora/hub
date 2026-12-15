<script setup lang="ts">
// Under the box of a conversation not started yet: who uses the customer's details, linking the privacy policy.
import { openExternalLink } from '@erplora/ui/shell';

defineProps<{
  businessName: string;
  privacyPolicyUrl: string;
}>();
</script>

<template>
  <p
    class="chat-privacy"
    data-testid="chat-privacy"
  >
    {{ $t('chat.start.privacy', { business: businessName }) }}
    <a
      :href="privacyPolicyUrl"
      target="_blank"
      rel="noopener noreferrer"
      @click="openExternalLink(privacyPolicyUrl, $event)"
    >{{ $t('chat.start.privacyLink') }}</a>.
  </p>
</template>

<style scoped>
.chat-privacy {
  margin: 0;
  padding: 4px 16px 8px;
  text-align: center;
  color: var(--ep-text-muted);
  font-size: 0.8125rem;
  line-height: 1.5;
}
.chat-privacy a {
  color: var(--ion-color-primary);
  text-decoration: underline;
  text-underline-offset: 2px;
}
</style>
