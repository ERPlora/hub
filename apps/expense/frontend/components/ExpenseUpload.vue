<script setup lang="ts">
import { HubIcon, useSession } from '@erplora/ui/shell';
import { IonButton } from '@ionic/vue';
import { computed, useTemplateRef } from 'vue';

const emit = defineEmits<{ files: [files: File[]] }>();
const session = useSession();
const canManage = computed(() => session.can('expense.manage'));
const picker = useTemplateRef<HTMLInputElement>('picker');
const camera = useTemplateRef<HTMLInputElement>('camera');

function picked(event: Event): void {
  const input = event.target as HTMLInputElement;
  emit('files', Array.from(input.files ?? []));
  input.value = '';
}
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
        @click="picker?.click()"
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
        @click="camera?.click()"
      >
        <HubIcon
          slot="icon-only"
          name="lucide:camera"
        />
      </ion-button>
    </div>
    <input
      ref="picker"
      class="expense-upload__input"
      data-testid="expense-file-input"
      type="file"
      multiple
      accept="application/pdf,image/*"
      tabindex="-1"
      aria-hidden="true"
      @change="picked"
    >
    <input
      ref="camera"
      class="expense-upload__input"
      data-testid="expense-camera-input"
      type="file"
      accept="image/*"
      capture="environment"
      tabindex="-1"
      aria-hidden="true"
      @change="picked"
    >
  </div>
</template>

<style scoped>
.expense-upload {
  position: relative;
}
.expense-upload__buttons {
  display: flex;
  gap: 4px;
}
.expense-upload__buttons ion-button {
  min-width: 44px;
  min-height: 44px;
}
.expense-upload__input {
  position: absolute;
  width: 1px;
  height: 1px;
  clip-path: inset(50%);
  overflow: hidden;
}
@media (min-width: 1024px) {
  .expense-upload__camera {
    display: none;
  }
}
</style>
