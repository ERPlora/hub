<script setup lang="ts">
// The notice of a product's, a service's or a set menu's form (INVENTORY-F30/F31, SERVICE-F34/F35, COMBO-F14) once the
// record saved and its photo did not: the form's own sentence, handed the server's reason (or «The photo could not be
// saved. Try again.»), and «Retry», which the form answers by saving again: what was changed since and the photo. It
// answers «Save» at the foot of the form, far from where it is painted, so it comes into view when it comes up.
// Hooks (`testid`): `-photo-failed` and `-photo-retry`.
import { InlineFeedback } from '@erplora/ui/components';
import { IonButton } from '@ionic/vue';
import { computed } from 'vue';

import { useBaseI18n } from '../lib/i18n';

const props = withDefaults(
  defineProps<{
    /** The photo's step refused (`useImageSave`); `null`: nothing to say. */
    failure: { reason: string } | null;
    /** The form is saving: «Retry» waits. */
    disabled?: boolean;
    testid: string;
  }>(),
  { disabled: false },
);
const emit = defineEmits<{ retry: [] }>();
defineSlots<{ default(props: { reason: string }): unknown }>();

const { t } = useBaseI18n();
const reason = computed(() => props.failure?.reason || t('base.imageField.notSaved'));
</script>

<template>
  <InlineFeedback
    v-if="failure"
    tone="warning"
    answers
    :data-testid="`${testid}-photo-failed`"
  >
    <slot :reason="reason" />
    <template #actions>
      <ion-button
        :data-testid="`${testid}-photo-retry`"
        fill="outline"
        size="small"
        :disabled="disabled"
        @click="emit('retry')"
      >
        {{ t('base.imageField.retry') }}
      </ion-button>
    </template>
  </InlineFeedback>
</template>
