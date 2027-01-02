<script setup lang="ts">
import { FilePicker } from '@erplora/ui/components';
import { HubIcon } from '@erplora/ui/shell';
import { IonButton } from '@ionic/vue';
import { useTemplateRef } from 'vue';

import type { RepresentationSubmissionOut } from '../../../../frontend/generated/operation-types/verifactu';

/** `missing`: what the form still needs here, said under the button once it was pressed without it. */
defineProps<{ name: RepresentationSubmissionOut['documents'][number]; file: File | null; missing?: string; disabled?: boolean }>();
const emit = defineEmits<{ pick: [file: File]; remove: [] }>();

const picker = useTemplateRef<{ open: () => void }>('picker');
</script>

<template>
  <div class="grant-document">
    <p
      v-if="name === 'signature_sample'"
      class="grant-document__hint"
      data-testid="verifactu-grant-signature-sample-why"
    >
      {{ $t('verifactu.grant.signatureSampleWhy') }}
    </p>
    <p
      v-if="name === 'representation_proof'"
      class="grant-document__hint"
      data-testid="verifactu-grant-representation-proof-why"
    >
      {{ $t('verifactu.grant.representationProofWhy') }}
    </p>
    <div class="grant-document__picker">
      <ion-button
        fill="outline"
        :data-testid="`verifactu-grant-choose-${name}`"
        :disabled="disabled"
        @click="picker?.open()"
      >
        <HubIcon
          slot="start"
          name="ion:file-tray-outline"
        />
        {{ $t(`verifactu.grant.choose.${name}`) }}
      </ion-button>
      <span
        v-if="file"
        class="grant-document__picked"
        :data-testid="`verifactu-grant-picked-${name}`"
      >
        <HubIcon name="ion:checkmark-circle-outline" />{{ file.name }}
        <ion-button
          fill="clear"
          size="small"
          color="medium"
          v-bind="{ 'aria-label': $t('verifactu.grant.remove', { name: file.name }), title: $t('verifactu.grant.remove', { name: file.name }) }"
          :data-testid="`verifactu-grant-remove-${name}`"
          @click="emit('remove')"
        >
          <HubIcon
            slot="icon-only"
            name="ion:close-circle-outline"
          />
        </ion-button>
      </span>
      <FilePicker
        ref="picker"
        :title="$t(`verifactu.grant.choose.${name}`)"
        accept=".pdf,application/pdf"
        :testid="`verifactu-grant-file-${name}`"
        @files="([file]) => emit('pick', file)"
      />
    </div>
    <p
      v-if="missing"
      data-missing
      role="alert"
      class="grant-document__missing"
      :data-testid="`verifactu-grant-missing-${name}`"
    >
      {{ missing }}
    </p>
  </div>
</template>

<style scoped>
.grant-document,
.grant-document__picker {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}
.grant-document {
  flex-direction: column;
  align-items: flex-start;
}
.grant-document__hint,
.grant-document__missing {
  margin: 0;
  color: var(--ion-color-medium, #8a8577);
  font-size: 0.85rem;
}
.grant-document__missing {
  color: var(--ion-color-danger, #c5000f);
}
.grant-document__picked {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.85rem;
}
.grant-document__picked > :deep(svg) {
  color: var(--ion-color-success, #2dd36f);
}
.grant-document ion-button {
  min-height: 44px;
  margin: 0;
}
</style>
