<script setup lang="ts">
import { FormModal } from '@erplora/ui/components';
import { IonSelect, IonSelectOption } from '@ionic/vue';
import { shallowRef, watch } from 'vue';

import type { SourceInfoOut, SourceIn } from '../operations';

const props = defineProps<{
  sources: readonly SourceInfoOut[];
  pending: boolean;
}>();
const emit = defineEmits<{ submit: [source: SourceIn] }>();
const open = defineModel<boolean>('open', { default: false });
const selected = shallowRef<SourceIn['key'] | ''>('');

watch(open, (isOpen) => {
  if (isOpen) selected.value = '';
});

function choose(event: CustomEvent<{ value?: SourceIn['key'] }>): void {
  selected.value = event.detail.value ?? '';
}

function submit(): void {
  if (!selected.value) return;
  emit('submit', { key: selected.value, params: {} });
}
</script>

<template>
  <FormModal
    v-model:open="open"
    :title="$t('reports.source.title')"
    :submit-label="$t('reports.source.submit')"
    :submit-disabled="!selected"
    :pending="pending"
    testid="report-source-picker"
    @submit="submit"
    @cancel="open = false"
  >
    <ion-select
      mode="md"
      fill="outline"
      data-testid="report-source-select"
      :label="$t('reports.source.label')"
      :placeholder="$t('reports.source.placeholder')"
      :value="selected"
      @ion-change="choose"
    >
      <ion-select-option
        v-for="source in props.sources"
        :key="source.key"
        :value="source.key"
      >
        {{ source.label }}
      </ion-select-option>
    </ion-select>
  </FormModal>
</template>
