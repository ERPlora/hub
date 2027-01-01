<script setup lang="ts">
// «Your messages» of Settings (WHATSAPP_INBOX-F40): the switch that signs each message a person writes in the inbox with
// their name, read live and saved at once; a failed save says so and goes back to how it was.
import { InlineFeedback } from '@erplora/ui/components';
import { IonNote, IonToggle } from '@ionic/vue';

import { useInboxSetting } from '../composables/useInboxSetting';

const { on: signs, ready, loadError, failed, save: sign } = useInboxSetting('sign_messages');
</script>

<template>
  <div class="ep-form-fields">
    <InlineFeedback
      v-if="loadError"
      tone="danger"
      data-testid="whatsapp-inbox-settings-sign-load-error"
      :heading="$t('whatsapp_inbox.settings.messages.loadError')"
    >
      {{ loadError.message }}
    </InlineFeedback>
    <ion-note
      v-else-if="!ready"
      data-testid="whatsapp-inbox-settings-sign-loading"
    >
      {{ $t('whatsapp_inbox.loading') }}
    </ion-note>
    <ion-toggle
      v-if="ready"
      data-testid="whatsapp-inbox-settings-sign"
      label-placement="end"
      justify="start"
      :checked="signs"
      @ion-change="sign($event.detail.checked)"
    >
      {{ $t('whatsapp_inbox.settings.messages.signMessages') }}
    </ion-toggle>
    <InlineFeedback
      v-if="failed"
      tone="danger"
      answers
      data-testid="whatsapp-inbox-settings-sign-error"
      :heading="$t('whatsapp_inbox.settings.messages.saveError')"
    />
  </div>
</template>
