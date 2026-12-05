<script setup lang="ts">
import { HubIcon } from '@erplora/ui/shell';
import { IonItem, IonLabel, IonList, IonPopover } from '@ionic/vue';

import type { ReportExportKind } from '../lib/exports';
import './notebook.css';

defineProps<{
  open: boolean;
  pending: ReportExportKind | null;
}>();
const emit = defineEmits<{
  'update:open': [open: boolean];
  recalculate: [];
  download: [kind: ReportExportKind];
}>();
const exports = [
  { kind: 'pdf', icon: 'ion:document-outline' },
  { kind: 'excel', icon: 'ion:grid-outline' },
  { kind: 'notebook', icon: 'ion:code-slash-outline' },
] as const;

function close(): void {
  emit('update:open', false);
}

function download(kind: ReportExportKind): void {
  close();
  emit('download', kind);
}
</script>

<template>
  <ion-popover
    :is-open="open"
    @will-dismiss="close"
  >
    <ion-list
      class="notebook-menu"
      role="menu"
    >
      <ion-item
        button
        role="menuitem"
        data-testid="notebook-recalculate"
        @click="close(); emit('recalculate')"
      >
        <HubIcon
          slot="start"
          name="ion:refresh-outline"
        />
        <ion-label>{{ $t('reports.notebook.recalculate') }}</ion-label>
      </ion-item>
      <ion-item
        v-for="item in exports"
        :key="item.kind"
        button
        role="menuitem"
        :disabled="pending !== null"
        :aria-busy="pending === item.kind"
        :data-testid="`notebook-export-${item.kind}`"
        @click="download(item.kind)"
      >
        <HubIcon
          slot="start"
          :name="item.icon"
        />
        <ion-label>{{ $t(`reports.notebook.exports.${item.kind}`) }}</ion-label>
      </ion-item>
    </ion-list>
  </ion-popover>
</template>
