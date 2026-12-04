<script setup lang="ts">
// The chat's account in the settings: every account connected in the Email inbox, by its address, with the chat's one
// marked. Without any, the way to connect one, whose window the page opens.
import { EmptyState } from '@erplora/ui/components';
import { HubIcon } from '@erplora/ui/shell';
import { IonButton, IonItem, IonList, IonRadio, IonRadioGroup } from '@ionic/vue';

defineProps<{ accounts: readonly { address: string }[] }>();
const account = defineModel<string>('account', { required: true });
const emit = defineEmits<{ connect: [] }>();
</script>

<template>
  <section
    class="settings-card"
    data-testid="chat-account"
  >
    <h2 class="settings-card__title">
      {{ $t('chat.account.title') }}
    </h2>
    <EmptyState
      v-if="!accounts.length"
      icon="ion:mail-outline"
      data-testid="chat-account-empty"
      :heading="$t('chat.account.none')"
    >
      <template #action>
        <ion-button
          data-testid="chat-account-connect"
          @click="emit('connect')"
        >
          {{ $t('chat.account.connect') }}
        </ion-button>
      </template>
    </EmptyState>
    <ion-radio-group
      v-else
      data-testid="chat-account-group"
      :value="account"
      @ion-change="account = $event.detail.value"
    >
      <ion-list lines="full">
        <ion-item
          v-for="row in accounts"
          :key="row.address"
        >
          <HubIcon
            slot="start"
            name="ion:mail-outline"
          />
          <ion-radio
            justify="space-between"
            :value="row.address"
            :data-testid="`chat-account-${row.address}`"
          >
            {{ row.address }}
          </ion-radio>
        </ion-item>
      </ion-list>
    </ion-radio-group>
  </section>
</template>
