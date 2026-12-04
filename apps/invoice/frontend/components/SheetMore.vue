<script setup lang="ts">
// The sheet's own «⋮» on a desktop and a tablet (INVOICE-F39). On a phone the bar's «⋮» is the only one, and this is its
// row «Save as template».
import { HubIcon, TopbarButton } from '@erplora/ui/shell';
import { IonButton } from '@ionic/vue';
import { computed } from 'vue';

import { usePhone } from '../../../../base/frontend/lib/phone';
import type { SheetTemplates } from '../composables/useSheetTemplates';
import { KEEP_OPTION, type TemplateMenu } from '../composables/useTemplateMenu';

const props = defineProps<{ templates: SheetTemplates; menu: TemplateMenu }>();

const phone = usePhone();
const expanded = computed(() => props.menu.open.value && props.menu.kind.value === 'more');
</script>

<template>
  <TopbarButton
    v-if="phone && templates.canKeep"
    icon="lucide:save"
    :label="$t('invoice.templates.keep')"
    data-testid="sheet-template-keep"
    @press="menu.pick(KEEP_OPTION)"
  />
  <ion-button
    v-else-if="!phone && menu.offersMore.value"
    fill="clear"
    aria-haspopup="menu"
    :aria-expanded="expanded ? 'true' : 'false'"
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
