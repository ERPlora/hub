<script setup lang="ts">
// The question a change of a repeating date asks first: that date alone («one») or it and every following one
// («following»). The page gives the words; the dialog only answers.
import { FormModal } from '@erplora/ui/components';
import { IonButton } from '@ionic/vue';

defineProps<{
  testid: string;
  title: string;
  message: string;
  thisLabel: string;
  followingLabel: string;
  pending?: boolean;
}>();

const emit = defineEmits<{ choose: [scope: 'one' | 'following'] }>();
const open = defineModel<boolean>('open', { default: false });
</script>

<template>
  <FormModal
    v-model:open="open"
    :testid="testid"
    size="sm"
    :title="title"
    :pending="pending"
    @submit="emit('choose', 'one')"
  >
    <p>{{ message }}</p>
    <template #footer>
      <ion-button
        fill="outline"
        :disabled="pending"
        :data-testid="`${testid}-this`"
        @click="emit('choose', 'one')"
      >
        {{ thisLabel }}
      </ion-button>
      <ion-button
        :disabled="pending"
        :data-testid="`${testid}-following`"
        @click="emit('choose', 'following')"
      >
        {{ followingLabel }}
      </ion-button>
    </template>
  </FormModal>
</template>
