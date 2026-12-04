<script setup lang="ts">
// Why a new sheet does not open: the texts of its template could not be read (INVOICE-F39).
import { InlineFeedback } from '@erplora/ui/components';
import { IonButton } from '@ionic/vue';

defineProps<{ reason: string }>();
const emit = defineEmits<{ retry: [] }>();
</script>

<template>
  <InlineFeedback
    tone="danger"
    role="alert"
    :heading="$t('invoice.templates.unreadable')"
    data-testid="sheet-start-failure"
  >
    {{ reason }}
    <template #actions>
      <ion-button
        fill="outline"
        data-testid="sheet-start-retry"
        @click="emit('retry')"
      >
        {{ $t('invoice.live.retry') }}
      </ion-button>
    </template>
  </InlineFeedback>
</template>
