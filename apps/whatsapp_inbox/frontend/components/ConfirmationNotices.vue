<script setup lang="ts">
// The WhatsApp that tells a customer that the business confirmed their booking (WHATSAPP_INBOX-F23, F26): one switch per
// notice this business can have, each a ready-made automation of Automatizaciones (`flow.recipe.enable` and `.disable`, a
// pause, never a delete).
import { InlineFeedback } from '@erplora/ui/components';
import { useCommand, useLive } from '@erplora/ui/sdk';
import { IonToggle } from '@ionic/vue';
import { computed, ref } from 'vue';

const NOTICES = [
  { key: 'appointment', recipe: 'whatsapp_inbox/appointment_confirmed' },
  { key: 'reservation', recipe: 'whatsapp_inbox/reservation_confirmed' },
];

const { data: shelf } = useLive('flow.recipe.list', {});
const enable = useCommand('flow.recipe.enable');
const disable = useCommand('flow.recipe.disable');
const failed = ref(false);
/** What the person just asked for, until the live list says it: a refusal takes it back. */
const asked = ref<Record<string, boolean>>({});

const notices = computed(() =>
  NOTICES.flatMap((notice) => {
    const found = shelf.value?.recipes.find((recipe) => recipe.ref === notice.recipe);
    return found ? [{ ...notice, on: asked.value[notice.recipe] ?? found.installed?.enabled === true }] : [];
  }),
);

async function save(notice: { recipe: string; on: boolean }, on: boolean): Promise<void> {
  if (on === notice.on) return;
  failed.value = false;
  asked.value = { ...asked.value, [notice.recipe]: on };
  try {
    await (on ? enable : disable).run({ recipe: notice.recipe });
  } catch {
    failed.value = true;
    asked.value = { ...asked.value, [notice.recipe]: !on };
  }
}
</script>

<template>
  <div
    v-if="notices.length"
    class="ep-form-fields"
    data-testid="whatsapp-inbox-notices"
  >
    <ion-toggle
      v-for="notice in notices"
      :key="notice.key"
      label-placement="end"
      justify="start"
      class="wa-notice"
      :checked="notice.on"
      :data-testid="`whatsapp-inbox-notice-${notice.key}`"
      @ion-change="save(notice, $event.detail.checked)"
    >
      {{ $t(`whatsapp_inbox.autoReplies.notices.${notice.key}`) }}
    </ion-toggle>
    <InlineFeedback
      v-if="failed"
      tone="danger"
      answers
      data-testid="whatsapp-inbox-notices-error"
      :heading="$t('whatsapp_inbox.autoReplies.notices.saveError')"
    />
  </div>
</template>

<style scoped>
.wa-notice::part(label) {
  white-space: normal;
}
</style>
