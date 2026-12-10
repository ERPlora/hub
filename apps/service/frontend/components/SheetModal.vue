<script setup lang="ts">
// The sheet a voucher's lists open over the packages table: its title, its list and «Close».
import { IonButton, IonButtons, IonContent, IonHeader, IonModal, IonTitle, IonToolbar } from '@ionic/vue';

import { useT } from '../composables/useT';

defineProps<{
  title: string;
  /** Prefix of the hooks: `<testid>`, `-title`, `-close`. */
  testid: string;
}>();
const open = defineModel<boolean>('open', { default: false });

const t = useT();
</script>

<template>
  <ion-modal
    :is-open="open"
    :data-testid="testid"
    @did-dismiss="open = false"
  >
    <ion-header>
      <ion-toolbar>
        <ion-title :data-testid="`${testid}-title`">
          <span>{{ title }}</span>
        </ion-title>
        <ion-buttons slot="end">
          <ion-button
            :data-testid="`${testid}-close`"
            @click="open = false"
          >
            {{ t('service.close') }}
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding">
      <slot />
    </ion-content>
  </ion-modal>
</template>
