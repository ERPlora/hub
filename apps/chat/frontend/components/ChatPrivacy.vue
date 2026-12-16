<script setup lang="ts">
// Under the box of a conversation not started yet: who uses the customer's details, linking the privacy policy.
import { openExternalLink } from '@erplora/ui/shell';
import { IonText } from '@ionic/vue';

defineProps<{
  businessName: string;
  privacyPolicyUrl: string;
}>();
</script>

<template>
  <ion-text color="medium">
    <p
      class="ion-text-center ion-no-margin ion-padding-horizontal"
      data-testid="chat-privacy"
    >
      <small>
        {{ $t('chat.start.privacy', { business: businessName }) }}
        <a
          :href="privacyPolicyUrl"
          target="_blank"
          rel="noopener noreferrer"
          @click="openExternalLink(privacyPolicyUrl, $event)"
        >{{ $t('chat.start.privacyLink') }}</a>.
      </small>
    </p>
  </ion-text>
</template>
