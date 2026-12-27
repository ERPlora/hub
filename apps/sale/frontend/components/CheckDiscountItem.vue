<script setup lang="ts">
// What a check's discount takes off, under its lines (`CheckLineItems`), inside the list of whoever shows them and in
// their words (`label`); nothing without a discount.
import type { Money } from '@erplora/ui/components';
import { IonItem, IonLabel, IonNote } from '@ionic/vue';

import { useLocale } from '../composables/useT';
import { signedMoney } from '../lib/format';

defineProps<{ amount: number; label: string; money: Money | undefined }>();
const locale = useLocale();
</script>

<template>
  <ion-item v-if="amount > 0">
    <ion-label>{{ label }}</ion-label>
    <ion-note slot="end">
      {{ signedMoney('−', amount, locale, money) }}
    </ion-note>
  </ion-item>
</template>
