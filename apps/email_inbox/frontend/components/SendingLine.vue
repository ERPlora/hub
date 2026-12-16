<script setup lang="ts">
// A reply on its way, in the composer's place: its author reads «Sending…» with «Undo»; anybody else, who is sending
// it. Nobody starts another reply in the conversation meanwhile.
import { InlineFeedback } from '@erplora/ui/components';
import { IonButton } from '@ionic/vue';

import { useT } from '../../../../base/frontend/lib/translate';

defineProps<{ mine: boolean; author: string; pending: boolean; testid: string }>();
const emit = defineEmits<{ undo: [] }>();

const t = useT();
</script>

<template>
  <InlineFeedback
    tone="info"
    role="status"
    :data-testid="testid"
    :heading="mine ? t('email_inbox.drafts.sending') : t('email_inbox.drafts.sendingBy', { name: author })"
  >
    <template
      v-if="mine"
      #actions
    >
      <ion-button
        fill="outline"
        size="small"
        :disabled="pending"
        :data-testid="`${testid}-undo`"
        @click="emit('undo')"
      >
        {{ t('email_inbox.drafts.undo') }}
      </ion-button>
    </template>
  </InlineFeedback>
</template>
