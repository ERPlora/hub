<script setup lang="ts">
import { HubIcon } from '@erplora/ui/shell';
import { IonButton } from '@ionic/vue';
</script>

<template>
  <IonButton
    fill="clear"
    :aria-label="$t('flow.steps.insert')"
    :title="$t('flow.steps.insert')"
  >
    <HubIcon
      slot="icon-only"
      name="ion:add-outline"
    />
  </IonButton>
</template>
