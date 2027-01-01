<script setup lang="ts">
// What a condition or a value reads of the event that starts the automation and the last such event did not bring
// (WORKBOOK FLOW-F10, F11), said beside it: `paths` are those data, and without them nothing is painted.
import { InlineFeedback } from '@erplora/ui/components';
import { computed } from 'vue';

import { usePhrasing } from '../composables/usePhrasing';
import { useTriggerEvent } from '../composables/useTriggerEvent';
import { eventLabel, pathLabel, quoted } from '../lib/phrasing';
import type { CatalogOut } from '../../../../frontend/generated/operation-types/flow';
import type { Step } from '../lib/document';

const props = defineProps<{ paths: readonly string[]; steps: readonly Step[]; catalog: CatalogOut | null }>();
const phrasing = usePhrasing();
const event = useTriggerEvent();

const said = computed(() => {
  const p = phrasing.value;
  const words = { steps: props.steps, catalog: props.catalog, p, event: event.value };
  const data = props.paths.map((path) => quoted(pathLabel(path, words), p)).join(', ');
  return p.t('flow.steps.notBrought', { event: quoted(eventLabel(event.value, props.catalog, p), p), data, n: props.paths.length });
});
</script>

<template>
  <InlineFeedback
    v-if="paths.length"
    tone="warning"
  >
    {{ said }}
  </InlineFeedback>
</template>
