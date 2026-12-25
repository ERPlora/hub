<script setup lang="ts">
// The template of the sheet in the bar (INVOICE-F39): on a desktop, a button with its name that opens the list; where
// the bar folds its actions, a row of its «⋮», whose rows take one line: the list says which one is in use. In the bar of
// a tablet the sheet's own «⋮» has the list (SheetMore).
import { HubIcon, TopbarButton, useTopbarMenu, vNativeAria } from '@erplora/ui/shell';
import { IonButton } from '@ionic/vue';
import { computed } from 'vue';

import { useDesktop } from '../../../../base/frontend/lib/desktop';
import type { SheetTemplates } from '../composables/useSheetTemplates';
import type { TemplateMenu } from '../composables/useTemplateMenu';
import { useT } from '../composables/useT';
import './sheet-pieces.css';

const props = defineProps<{ templates: SheetTemplates; menu: TemplateMenu }>();

const t = useT();
const listed = useTopbarMenu();
const desktop = useDesktop();
const label = computed(() => t('invoice.templates.shown', { name: props.templates.name.value }));
const expanded = computed(() => props.menu.open.value && props.menu.kind.value === 'choose');
</script>

<template>
  <TopbarButton
    v-if="listed && templates.canChoose.value"
    icon="ion:document-outline"
    :label="$t('invoice.templates.title')"
    data-testid="sheet-template"
    @press="menu.present('choose')"
  />
  <ion-button
    v-else-if="desktop && templates.canChoose.value"
    v-native-aria="{ 'aria-expanded': expanded ? 'true' : 'false' }"
    fill="clear"
    class="sheet-template"
    aria-haspopup="menu"
    :aria-label="label"
    :title="label"
    data-testid="sheet-template"
    @click="menu.present('choose', $event)"
  >
    <HubIcon
      slot="start"
      name="ion:document-outline"
    />
    <span class="sheet-template__name">{{ templates.name.value }}</span>
    <HubIcon
      slot="end"
      name="ion:chevron-down-outline"
    />
  </ion-button>
</template>
