<script setup lang="ts">
// The part of a file's menu in Files that changes nothing: open it in the viewer, download it and, in the folder an app
// shows, go to the record the file belongs to, in that app's words (`record`; empty: there is none).
import { HubIcon } from '@erplora/ui/shell';
import { IonItem, IonLabel } from '@ionic/vue';

import { useBaseI18n } from '../lib/i18n';

defineProps<{ record: string }>();
const emit = defineEmits<{ open: []; download: []; record: [] }>();

const { t } = useBaseI18n();
</script>

<template>
  <ion-item
    button
    :detail="false"
    data-testid="files-action-open"
    @click="emit('open')"
  >
    <HubIcon
      slot="start"
      name="ion:open-outline"
    />
    <ion-label>{{ t('base.files.actions.open') }}</ion-label>
  </ion-item>
  <ion-item
    button
    :detail="false"
    data-testid="files-action-download"
    @click="emit('download')"
  >
    <HubIcon
      slot="start"
      name="ion:download-outline"
    />
    <ion-label>{{ t('base.files.actions.download') }}</ion-label>
  </ion-item>
  <ion-item
    v-if="record"
    button
    :detail="false"
    data-testid="files-action-record"
    @click="emit('record')"
  >
    <HubIcon
      slot="start"
      name="ion:document-text-outline"
    />
    <ion-label>{{ record }}</ion-label>
  </ion-item>
</template>
