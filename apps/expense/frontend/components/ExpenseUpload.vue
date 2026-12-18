<script setup lang="ts">
import { FilePicker } from '@erplora/ui/components';
import { HubIcon, useSession } from '@erplora/ui/shell';
import { IonButton } from '@ionic/vue';
import { computed, useTemplateRef } from 'vue';

const emit = defineEmits<{ files: [files: File[]] }>();
const session = useSession();
const canManage = computed(() => session.can('expense.manage'));
const picker = useTemplateRef<{ open: () => void }>('picker');
const camera = useTemplateRef<{ open: () => void }>('camera');
</script>

<template>
  <div class="expense-upload">
    <div
      v-if="canManage"
      class="expense-upload__buttons"
    >
      <ion-button
        fill="clear"
        data-testid="expense-upload"
        :aria-label="$t('expense.upload.button')"
        :title="$t('expense.upload.button')"
        @click="picker?.open()"
      >
        <HubIcon
          slot="icon-only"
          name="ion:cloud-upload-outline"
        />
      </ion-button>
      <ion-button
        class="expense-upload__camera"
        fill="clear"
        data-testid="expense-camera"
        :aria-label="$t('expense.upload.camera')"
        :title="$t('expense.upload.camera')"
        @click="camera?.open()"
      >
        <HubIcon
          slot="icon-only"
          name="lucide:camera"
        />
      </ion-button>
    </div>
    <FilePicker
      ref="picker"
      :title="$t('expense.upload.button')"
      accept="application/pdf,image/*"
      multiple
      testid="expense-file-input"
      @files="emit('files', $event)"
    />
    <FilePicker
      ref="camera"
      :title="$t('expense.upload.camera')"
      accept="image/*"
      capture="environment"
      testid="expense-camera-input"
      @files="emit('files', $event)"
    />
  </div>
</template>

<style scoped>
.expense-upload__buttons {
  display: flex;
  gap: 4px;
}
.expense-upload__buttons ion-button {
  min-width: 44px;
  min-height: 44px;
}
@media (min-width: 1024px) {
  .expense-upload__camera {
    display: none;
  }
}
</style>
