<script setup lang="ts">
// The sheet's own «⋮» in the bar (INVOICE-F39). Where the bar folds its actions, its «⋮» is the only one, and this is
// its row «Save as template».
import { HubIcon, TopbarButton, useTopbarMenu, vNativeAria } from '@erplora/ui/shell';
import { IonButton } from '@ionic/vue';
import { computed } from 'vue';

import type { SheetTemplates } from '../composables/useSheetTemplates';
import { KEEP_OPTION, type TemplateMenu } from '../composables/useTemplateMenu';

const props = defineProps<{ templates: SheetTemplates; menu: TemplateMenu }>();

const listed = useTopbarMenu();
const expanded = computed(() => props.menu.open.value && props.menu.kind.value === 'more');
</script>

<template>
  <TopbarButton
    v-if="listed && templates.canKeep"
    icon="lucide:save"
    :label="$t('invoice.templates.keep')"
    data-testid="sheet-template-keep"
    @press="menu.pick(KEEP_OPTION)"
  />
  <ion-button
    v-else-if="!listed && menu.offersMore.value"
    v-native-aria="{ 'aria-expanded': expanded ? 'true' : 'false' }"
    fill="clear"
    aria-haspopup="menu"
    :aria-label="$t('invoice.sheet.menu.sheet')"
    :title="$t('invoice.sheet.menu.sheet')"
    data-testid="sheet-more"
    @click="menu.present('more', $event)"
  >
    <HubIcon
      slot="icon-only"
      name="ion:ellipsis-vertical"
    />
  </ion-button>
</template>
