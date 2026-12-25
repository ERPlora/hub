<script setup lang="ts">
// The menu and the window of a sheet's template (INVOICE-F39), in the page and not in the bar: the bar's «⋮»
// takes what it holds away when it closes.
import type { SheetTemplates } from '../composables/useSheetTemplates';
import type { TextsPayload } from '../composables/useSheetTexts';
import type { TemplateMenu } from '../composables/useTemplateMenu';
import SheetMenu from './SheetMenu.vue';
import TemplateFormModal from './TemplateFormModal.vue';

const props = defineProps<{ templates: SheetTemplates; menu: TemplateMenu; texts: () => TextsPayload }>();
const { open, anchor, raised, keeping, options, title } = props.menu;
</script>

<template>
  <SheetMenu
    v-model:open="open"
    :event="anchor"
    :raised="raised"
    :title="title"
    :options="options"
    class="sheet-menu--names"
    testid="sheet-template-menu"
    @pick="menu.pick($event)"
  />
  <TemplateFormModal
    v-if="templates.canKeep"
    v-model:open="keeping"
    :templates="templates"
    :texts="texts"
  />
</template>
