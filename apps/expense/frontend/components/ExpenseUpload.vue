<script setup lang="ts">
import { HubIcon, useSession } from '@erplora/ui/shell';
import { IonButton, IonIcon } from '@ionic/vue';
import { addIcons } from 'ionicons';
import { cameraOutline } from 'ionicons/icons';
import { computed, shallowRef, useTemplateRef } from 'vue';

addIcons({ 'camera-outline': cameraOutline });

const emit = defineEmits<{ files: [files: File[]] }>();
const session = useSession();
const canManage = computed(() => session.can('expense.manage'));
const picker = useTemplateRef<HTMLInputElement>('picker');
const camera = useTemplateRef<HTMLInputElement>('camera');
const dropping = shallowRef(false);
let depth = 0;

function hasFiles(event: DragEvent): boolean {
  return Array.from(event.dataTransfer?.types ?? []).includes('Files');
}

function enter(event: DragEvent): void {
  if (!canManage.value || !hasFiles(event)) return;
  event.preventDefault();
  depth += 1;
  dropping.value = true;
}

function leave(): void {
  depth = Math.max(0, depth - 1);
  if (!depth) dropping.value = false;
}

function drop(event: DragEvent): void {
  depth = 0;
  dropping.value = false;
  if (!canManage.value || !hasFiles(event)) return;
  event.preventDefault();
  emit('files', Array.from(event.dataTransfer?.files ?? []));
}

function picked(event: Event): void {
  const input = event.target as HTMLInputElement;
  emit('files', Array.from(input.files ?? []));
  input.value = '';
}
</script>

<template>
  <div
    class="expense-upload"
    data-testid="expense-drop-target"
    @dragenter="enter"
    @dragover="canManage && hasFiles($event) && $event.preventDefault()"
    @dragleave="leave"
    @drop="drop"
  >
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
        <IonIcon
          slot="icon-only"
          name="camera-outline"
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
    <div
      v-if="dropping"
      class="expense-upload__zone ep-glass"
      data-testid="expense-drop-zone"
    >
      <HubIcon name="ion:cloud-upload-outline" />
      <strong>{{ $t('expense.upload.drop') }}</strong>
      <span>{{ $t('expense.upload.formats') }}</span>
    </div>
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
.expense-upload__zone {
  position: absolute;
  inset: 8px;
  z-index: 20;
  display: grid;
  place-content: center;
  justify-items: center;
  gap: 10px;
  min-height: 180px;
  border: 2px dashed var(--ep-primary-text);
  border-radius: var(--ep-radius-lg);
  text-align: center;
  pointer-events: none;
}
.expense-upload__zone > ion-icon {
  color: var(--ep-primary-text);
  font-size: 48px;
}
.expense-upload__zone span {
  color: var(--ep-text-muted);
}
@media (min-width: 1024px) {
  .expense-upload__camera {
    display: none;
  }
}
</style>
