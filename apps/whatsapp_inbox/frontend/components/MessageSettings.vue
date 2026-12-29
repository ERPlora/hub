<script setup lang="ts">
// «Your messages» of Settings (WHATSAPP_INBOX-F40): the switch that signs each message a person writes in the inbox with
// their name, read live and saved at once; a failed save says so and goes back to how it was.
import { InlineFeedback } from '@erplora/ui/components';
import { useCommand, useLive } from '@erplora/ui/sdk';
import { IonToggle } from '@ionic/vue';
import { ref, watch } from 'vue';

const { data: settings, error: loadError } = useLive('whatsapp_inbox.settings.get', {});
const { run } = useCommand('whatsapp_inbox.settings.update');

const signs = ref(false);
const failed = ref(false);
watch(settings, (saved) => (signs.value = saved?.sign_messages ?? false), { immediate: true });

async function sign(on: boolean): Promise<void> {
  if (on === signs.value) return;
  signs.value = on;
  failed.value = false;
  try {
    await run({ sign_messages: on });
  } catch {
    failed.value = true;
    signs.value = !on;
  }
}
</script>

<template>
  <div class="wa-messages">
    <InlineFeedback
      v-if="loadError"
      tone="danger"
      data-testid="whatsapp-inbox-settings-sign-load-error"
      :heading="$t('whatsapp_inbox.settings.messages.loadError')"
    >
      {{ loadError.message }}
    </InlineFeedback>
    <p
      v-else-if="!settings"
      class="wa-messages__hint"
      data-testid="whatsapp-inbox-settings-sign-loading"
    >
      {{ $t('whatsapp_inbox.loading') }}
    </p>
    <ion-toggle
      v-if="settings"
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

<style scoped>
.wa-messages {
  display: grid;
  gap: 8px;
}

.wa-messages__hint {
  margin: 0;
  color: var(--ion-color-medium-shade);
}
</style>
