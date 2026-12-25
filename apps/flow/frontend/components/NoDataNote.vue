<script setup lang="ts">
// Why there are no data of what starts the automation to choose (WORKBOOK FLOW-F10, F11), where they would be:
// «Which data?» and a condition's rows. `testid` prefixes its hooks: `-loading`, `-error`, `-retry`, `-not-yet`, `-none`.
import { IonText } from '@ionic/vue';

import { useEventSample } from '../composables/useEventSample';
import type { DataChoice } from '../lib/document';
import CatalogError from './CatalogError.vue';
import LoadingNote from './LoadingNote.vue';

defineProps<{ choices: readonly DataChoice[]; testid: string }>();
const { state, error, reload } = useEventSample();
</script>

<template>
  <LoadingNote
    v-if="state === 'loading'"
    :data-testid="`${testid}-loading`"
  />
  <CatalogError
    v-else-if="state === 'failed'"
    :error="error"
    :testid="testid"
    @retry="reload"
  />
  <IonText
    v-else-if="state === 'missing'"
    color="medium"
    class="ion-display-block"
    :data-testid="`${testid}-not-yet`"
  >
    {{ $t('flow.picker.notYet') }}
  </IonText>
  <IonText
    v-else-if="!choices.length"
    color="medium"
    class="ion-display-block"
    :data-testid="`${testid}-none`"
  >
    {{ $t('flow.picker.none') }}
  </IonText>
</template>
