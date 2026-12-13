<script setup lang="ts">
import { IonInput, IonInputPasswordToggle } from '@ionic/vue';

import { useT } from '../../../../base/frontend/lib/translate';

defineProps<{ label: string; autocomplete: 'current-password' | 'new-password'; error?: string }>();
const password = defineModel<string>({ required: true });
const t = useT();
</script>

<template>
  <ion-input
    v-model="password"
    mode="md"
    fill="outline"
    label-placement="floating"
    type="password"
    name="password"
    :autocomplete="autocomplete"
    :label="label"
    :error-text="error"
    :class="{ 'ion-invalid ion-touched': error }"
  >
    <ion-input-password-toggle
      slot="end"
      :show-label="t('email_inbox.connect.showPassword')"
      :hide-label="t('email_inbox.connect.hidePassword')"
    />
  </ion-input>
</template>
