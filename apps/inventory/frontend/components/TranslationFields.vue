<script setup lang="ts">
// The name and, when the form has one, the description of a product or a category in the other language of the
// public pages, under a heading that names that language (INVENTORY-F38).
import { IonInput, IonNote, IonTextarea } from '@ionic/vue';
import { computed } from 'vue';

import { useT } from '../composables/useT';
import { languageName } from '../lib/translation';

const props = defineProps<{
  testid: string;
  language: string;
  name: string;
  description?: string;
  nameError?: string;
  descriptionError?: string;
  hint?: string;
}>();
const emit = defineEmits<{
  'update:name': [value: string];
  'update:description': [value: string];
}>();

const { t, locale } = useT();
const heading = computed(() => t('inventory.translation.heading', { language: languageName(props.language, locale.value) }));
const text = (value: unknown): string => (value === null || value === undefined ? '' : String(value));
</script>

<template>
  <div :data-testid="testid">
    <h3 :data-testid="`${testid}-heading`">
      {{ heading }}
    </h3>
    <ion-input
      :data-testid="`${testid}-name`"
      :model-value="name"
      :label="$t('inventory.form.name')"
      label-placement="floating"
      fill="outline"
      mode="md"
      :maxlength="200"
      :error-text="nameError"
      @update:model-value="emit('update:name', text($event))"
    />
    <ion-textarea
      v-if="description !== undefined"
      :data-testid="`${testid}-description`"
      :model-value="description"
      :label="$t('inventory.form.description')"
      label-placement="floating"
      fill="outline"
      mode="md"
      :auto-grow="true"
      :error-text="descriptionError"
      @update:model-value="emit('update:description', text($event))"
    />
    <ion-note
      v-if="hint"
      :data-testid="`${testid}-hint`"
    >
      {{ hint }}
    </ion-note>
  </div>
</template>
