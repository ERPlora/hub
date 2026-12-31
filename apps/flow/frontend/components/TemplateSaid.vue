<script setup lang="ts">
// A WhatsApp template «Try it» says a step would send (WORKBOOK FLOW-F13, F31): the text the customer would read, with
// the data in its blanks. Until the approved templates are read, or when the chosen one is no longer among them, its
// name and its data.
import { computed } from 'vue';

import { renderTemplate } from '../../../../base/frontend/lib/template-blanks';
import { useFillableTemplates } from '../composables/useFillableTemplates';
import { joined } from '../lib/figures';

interface TemplateParam {
  name?: string;
  language?: string;
  variables?: unknown[];
}

const props = defineProps<{ value: unknown }>();
const templates = useFillableTemplates();

const text = computed(() => {
  const { name = '', language = '', variables = [] } = (props.value ?? {}) as TemplateParam;
  const data = variables.map(String);
  const row = templates.data.value?.rows.find((one) => one.name === name && (!language || one.language === language));
  return row ? renderTemplate(row.body, data) : [name, joined(data)].filter(Boolean).join(' · ');
});
</script>

<template>
  <span>{{ text }}</span>
</template>
