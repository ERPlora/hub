<script setup lang="ts">
// Why the sheet was not saved or issued, above it. A refusal says what the server said; what may work again says
// `heading`, why, that what was written stays on the sheet, and offers «Retry».
import { InlineFeedback } from '@erplora/ui/components';
import { IonButton } from '@ionic/vue';
import { computed, ref, watch } from 'vue';

import { useT } from '../composables/useT';
import type { SheetFailure } from '../lib/sheetProblems';

const props = defineProps<{
  failure: SheetFailure;
  /** What a failure that may work again says first. */
  heading: string;
  /** Its hooks: `<testid>-failure` and `<testid>-retry`. */
  testid: string;
}>();
const emit = defineEmits<{ retry: [] }>();

const t = useT();
/** Each try that stops is a notice of its own, also when it says the same: it comes into view again. */
const tries = ref(0);
watch(
  () => props.failure,
  () => (tries.value += 1),
);
const text = computed(() => {
  if (!props.failure.retry) return '';
  const said = props.failure.message === props.heading ? '' : `${props.failure.message} `;
  return `${said}${t('invoice.sheet.keptOnSheet')}`;
});
</script>

<template>
  <InlineFeedback
    :key="tries"
    tone="danger"
    answers
    role="alert"
    :heading="failure.retry ? heading : failure.message"
    :data-testid="`${testid}-failure`"
  >
    {{ text }}
    <template
      v-if="failure.retry"
      #actions
    >
      <ion-button
        fill="outline"
        :data-testid="`${testid}-retry`"
        @click="emit('retry')"
      >
        {{ $t('invoice.live.retry') }}
      </ion-button>
    </template>
  </InlineFeedback>
</template>
